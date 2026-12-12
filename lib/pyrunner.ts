// Real Python in the browser (Pyodide, in a Web Worker so a bad loop can't freeze the page),
// with SQLite for SQL exercises.
const PYV = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/';

export const PY_RUN = `
import json, io, contextlib
def _norm(v):
    if isinstance(v, float):
        return int(v) if v.is_integer() else round(v, 6)
    if isinstance(v, (list, tuple)):
        return [_norm(x) for x in v]
    if isinstance(v, dict):
        return {str(k): _norm(x) for k, x in v.items()}
    return v
_ns = {}
_buf = io.StringIO()
with contextlib.redirect_stdout(_buf):
    exec(__code, _ns)
_f = _ns.get(__fn)
if _f is None:
    _res = {"error": "Define a function named " + __fn}
else:
    _out = []
    for _t in json.loads(__tests):
        try:
            with contextlib.redirect_stdout(_buf):
                _got = _f(*_t["args"])
            _out.append({"ok": json.dumps(_norm(_got), sort_keys=True) == json.dumps(_norm(_t.get("expect")), sort_keys=True), "got": json.dumps(_norm(_got))})
        except Exception as _e:
            _out.append({"ok": False, "got": "Error: " + type(_e).__name__ + ": " + str(_e)})
    _res = {"out": _out}
_res["stdout"] = _buf.getvalue()[-2000:]
json.dumps(_res)
`;

export const SQL_RUN = `
import json, sqlite3
def _norm(v):
    if isinstance(v, float):
        return int(v) if v.is_integer() else round(v, 4)
    return v
_con = sqlite3.connect(":memory:")
_con.executescript(__seed)
_q = __code.strip()
_cur = _con.execute(_q)
_cols = [d[0] for d in _cur.description] if _cur.description else []
_rows = [[_norm(x) for x in r] for r in _cur.fetchall()]
_exp = json.loads(__expect)
_ok = None
if _exp is not None:
    _e = [[_norm(x) for x in r] for r in _exp]
    _ok = (_rows == _e) if "order by" in _q.lower() else (sorted(json.dumps(r) for r in _rows) == sorted(json.dumps(r) for r in _e))
json.dumps({"cols": _cols, "rows": _rows[:50], "count": len(_rows), "ok": _ok})
`;

export const SQL_SEED_EMP = "CREATE TABLE employees(id INTEGER, name TEXT, department TEXT, salary INTEGER);\nINSERT INTO employees VALUES (1,'Ana','Eng',100),(2,'Bo','Eng',150),(3,'Cy','Eng',200),(4,'Di','Finance',120),(5,'Ed','Finance',120),(6,'Fa','Finance',90),(7,'Gu','Sales',80);";
export const SQL_SEED_ORD = "CREATE TABLE orders(id INTEGER, order_date TEXT, amount REAL, status TEXT);\nINSERT INTO orders VALUES (1,'2026-01-05',100,'paid'),(2,'2026-01-20',50.5,'paid'),(3,'2026-02-01',30,'refunded'),(4,'2026-02-03',20,'paid'),(5,'2026-03-11',75.25,'paid');";

let worker: Worker | null = null;
let ready: Promise<boolean> | null = null;
let seq = 0;
const waiting: Record<number, (r: any) => void> = {};

export function pyBoot() {
  if (worker && ready) return ready;
  const src = `importScripts('${PYV}pyodide.js');
let py=null;
const ready=(async()=>{py=await loadPyodide({indexURL:'${PYV}'});await py.loadPackage('sqlite3');postMessage({ready:true})})().catch(e=>postMessage({fatal:String(e&&e.message||e)}));
onmessage=async e=>{await ready;const d=e.data;try{
 py.globals.set('__code',d.code);py.globals.set('__fn',d.fn||'');py.globals.set('__tests',JSON.stringify(d.tests||[]));py.globals.set('__seed',d.seed||'');py.globals.set('__expect',JSON.stringify(d.expect===undefined?null:d.expect));
 const out=py.runPython(d.script);postMessage({id:d.id,res:JSON.parse(out)})}catch(err){const m=String(err&&err.message||err).trim().split('\\n');postMessage({id:d.id,res:{error:m.slice(-2).join(' ')}})}};`;
  worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
  ready = new Promise((ok, bad) => {
    worker!.onmessage = (e) => { const d = e.data; if (d.ready) return ok(true); if (d.fatal) return bad(d.fatal); waiting[d.id]?.(d.res); delete waiting[d.id]; };
  });
  return ready;
}

export async function pyRun(msg: { script: string; code: string; fn?: string; tests?: any[]; seed?: string; expect?: any }, ms = 6000): Promise<any> {
  try { await pyBoot(); } catch { worker = null; ready = null; return { error: 'Python could not load. Your answer can still be reviewed by AI.' }; }
  return new Promise((res) => {
    const id = ++seq;
    const to = setTimeout(() => { if (waiting[id]) { delete waiting[id]; worker?.terminate(); worker = null; ready = null; res({ error: `Timed out after ${ms / 1000} seconds. Check for an infinite loop.` }); } }, ms);
    waiting[id] = (r) => { clearTimeout(to); res(r); };
    worker!.postMessage({ ...msg, id });
  });
}
