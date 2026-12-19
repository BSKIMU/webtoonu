// A query string can return today's bytes at yesterday's URL after Pages swaps releases.
// Pin the app graph by filename, keeping modules next to their relative assets.
export function pagesSource(text,commit,rootFile,stamp=false){
 const version='?v=gh-'+commit;
 const source=text.replace(/\?v=[\w.-]+/g,version);
 if(!rootFile)return source;
 if(stamp){
  return source.replace(/(["'](?:\.\/)?)([\w.-]+\.(?:css|js))(?:\?v=[\w.-]+)?(?=["'])/g,'$1gh-'+commit+'-$2');
 }
 // Keep the previous entry paths for bookmarks, older HTML and release tools.
 return source.replace(/((?:\bfrom\s*|\bimport\s*\(?\s*|\b(?:href|src)=)["'](?:\.\/)?[\w.-]+\.(?:css|js))(?=["'])/g,'$1'+version);
}
