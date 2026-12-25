"""Loopback-only, self-contained GLB conversions. No source paths from clients."""
import json, os, shutil, struct, subprocess, sys, tempfile, zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent

def validate(source):
    with source.open('rb') as f:
        magic, version, length, n, kind = struct.unpack('<4sIII4s', f.read(20))
        if (magic, version, length, kind) != (b'glTF', 2, source.stat().st_size, b'JSON') or n > min(length-20, 96<<20):
            raise ValueError()
        doc = json.loads(f.read(n))
    if not doc.get('meshes'):
        raise ValueError()
    for key in ('buffers','images'):
        for item in doc.get(key,[]):
            if 'uri' in item and not item['uri'].startswith('data:'):
                raise ValueError()

def convert(handler, blender, lock):
    fmt = handler.path.split('/')[-1]
    if fmt not in ('fbx','blend','obj','skp'):
        return handler.send_error(404)
    if fmt!='skp' and not blender:
        return handler.fail(503,'로컬 Blender 실행 파일을 찾지 못했습니다.')
    try:
        size = int(handler.headers.get('Content-Length','0'))
    except ValueError:
        return handler.send_error(400)
    if not 20 <= size <= 768<<20:
        return handler.fail(413,'768 MiB 이하의 GLB 모델만 변환할 수 있습니다.')
    if not lock.acquire(False):
        return handler.fail(409,'다른 모델을 변환 중입니다. 잠시 후 다시 시도하세요.')
    try:
        temp = HERE.parent/'local'/'tmp'
        temp.mkdir(parents=True,exist_ok=True)
        with tempfile.TemporaryDirectory(dir=temp) as tmp:
            root = Path(tmp)
            source = root/'input.glb'
            handler.connection.settimeout(120)
            with source.open('wb') as f:
                while size:
                    chunk = handler.rfile.read(min(1<<20,size))
                    if not chunk:
                        return handler.fail(400,'모델 전송이 중단되었습니다.')
                    f.write(chunk)
                    size -= len(chunk)
            try:
                validate(source)
            except (ValueError,TypeError,AttributeError,struct.error):
                return handler.fail(400,'외부 파일을 참조하지 않는 GLB 모델이 필요합니다.')
            out = root/'files'
            out.mkdir()
            target = out/('model.'+fmt)
            args = [blender,'-b','--factory-startup','--disable-autoexec','--python-exit-code','1',
                    '--python',str(HERE/'export_model.py'),'--',str(source),str(target)]
            if fmt=='skp':
                python = Path.home()/'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe'
                args=[os.environ.get('SKP_PYTHON',str(python) if python.exists() else sys.executable),
                      '-I',str(HERE/'write_skp.py'),str(source),str(target)]
            result = subprocess.run(args,cwd=root,capture_output=True,timeout=600,
                                    creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0))
            if result.returncode or not target.is_file() or target.stat().st_size<32:
                print(result.stdout[-1200:],result.stderr[-300:],flush=True)
                return handler.fail(422,'모델 변환 실패 · 모델 크기와 재질을 확인하세요.')
            if fmt=='obj':
                target = root/'model.zip'
                with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=1) as z:
                    for file in out.rglob('*'):
                        if file.is_file():
                            z.write(file,file.relative_to(out))
            handler.send_response(200)
            handler.send_header('Content-Type','application/zip' if fmt=='obj' else 'application/octet-stream')
            handler.send_header('Content-Length',str(target.stat().st_size))
            handler.send_header('Cache-Control','no-store')
            handler.end_headers()
            with target.open('rb') as f:
                shutil.copyfileobj(f,handler.wfile,1<<20)
    except subprocess.TimeoutExpired:
        handler.fail(504,'변환 시간이 10분을 초과했습니다.')
    finally:
        lock.release()
