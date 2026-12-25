// The replay never opens the traveller’s stores. Skip loading the app if isolation fails.
(() => {
  function memory() {
    const items = new Map();
    return { getItem:k=>items.get(k)??null, setItem:(k,v)=>items.set(k,String(v)),
      clear:()=>items.clear(), removeItem:k=>items.delete(k), key:i=>[...items.keys()][i]??null,
      get length(){return items.size} };
  }
  const db = window.indexedDB;
  Object.defineProperties(window, {
    localStorage:{value:memory()}, sessionStorage:{value:memory()},
    indexedDB:{value:{open:(key,...args)=>db.open('tl-orbit-review-'+key,...args)}}
  });
  window.orbitIsolated=true;
})();
