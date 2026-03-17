/**
 * @file Type declarations for Skulpt runtime API.
 *
 * Covers only the subset we use. Skulpt is a CJS global (`Sk`) — these declarations
 * let TypeScript understand its shape without modifying Skulpt itself.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

// Skulpt attaches to globalThis when required
declare const Sk: SkulptStatic;

interface SkulptStatic {
  configure(options: SkulptConfig): void;
  compile(
    source: string,
    filename: string,
    mode: string,
    canSuspend?: boolean,
  ): SkulptCompiled;
  importMainWithBody(
    name: string,
    dumpJS: boolean,
    body: string,
    canSuspend?: boolean,
  ): any;

  parse(filename: string, source: string): SkulptParseResult;
  astFromParse(
    cst: any,
    filename: string,
    flags?: number,
  ): SkulptAST;
  symboltable(ast: SkulptAST, filename: string): any;

  misceval: {
    asyncToPromise(fn: () => any): Promise<any>;
    loadname(name: string, gbl: Record<string, any>): any;
  };

  ffi: {
    remapToJs(pyObj: any): any;
    remapToPy(jsObj: any): any;
  };

  builtin: {
    str: new (s: string) => SkulptPyStr;
    int_: new (n: number) => any;
    float_: new (n: number) => any;
    bool: { true$: any; false$: any };
    none: { none$: any };
    func: new (fn: (...args: any[]) => any) => any;
    list: new (items?: any[]) => any;
    tuple: new (items?: any[]) => any;
    dict: new (items?: any[]) => any;
    set: new (items?: any[]) => any;
    isinstance(obj: any, type: any): any;
    checkNone(obj: any): boolean;
  };

  builtins: Record<string, any>;

  astnodes: SkulptAstNodes;

  python3: any;
  __future__: any;
  global: Record<string, any>;
}

interface SkulptConfig {
  output?: (text: string) => void;
  read?: (filename: string) => string;
  __future__?: any;
  execLimit?: number;
}

interface SkulptCompiled {
  funcname: string;
  code: string;
  filename: string;
}

interface SkulptParseResult {
  cst: any;
  flags: number;
}

interface SkulptAST {
  body: SkulptAstNode[];
  _fields?: readonly string[];
}

interface SkulptAstNode {
  lineno: number;
  col_offset: number;
  _fields?: readonly string[];
  [key: string]: any;
}

interface SkulptPyStr {
  v: string;
  $mangled: string;
}

interface SkulptAstNodes {
  // Statement nodes
  Assign: SkulptAstNodeConstructor;
  AugAssign: SkulptAstNodeConstructor;
  Expr: SkulptAstNodeConstructor;
  FunctionDef: SkulptAstNodeConstructor;
  AsyncFunctionDef: SkulptAstNodeConstructor;
  ClassDef: SkulptAstNodeConstructor;
  Return: SkulptAstNodeConstructor;
  Delete: SkulptAstNodeConstructor;
  For: SkulptAstNodeConstructor;
  AsyncFor: SkulptAstNodeConstructor;
  While: SkulptAstNodeConstructor;
  If: SkulptAstNodeConstructor;
  With: SkulptAstNodeConstructor;
  Raise: SkulptAstNodeConstructor;
  Try: SkulptAstNodeConstructor;
  Import: SkulptAstNodeConstructor;
  ImportFrom: SkulptAstNodeConstructor;
  Global: SkulptAstNodeConstructor;
  Nonlocal: SkulptAstNodeConstructor;
  Pass: SkulptAstNodeConstructor;
  Break: SkulptAstNodeConstructor;
  Continue: SkulptAstNodeConstructor;

  // Expression nodes
  Call: SkulptAstNodeConstructor;
  Name: SkulptAstNodeConstructor;
  Str: SkulptAstNodeConstructor;
  Num: SkulptAstNodeConstructor;
  BinOp: SkulptAstNodeConstructor;
  UnaryOp: SkulptAstNodeConstructor;
  BoolOp: SkulptAstNodeConstructor;
  Compare: SkulptAstNodeConstructor;
  Attribute: SkulptAstNodeConstructor;
  Subscript: SkulptAstNodeConstructor;
  List: SkulptAstNodeConstructor;
  Tuple: SkulptAstNodeConstructor;
  Dict: SkulptAstNodeConstructor;
  Set: SkulptAstNodeConstructor;
  Lambda: SkulptAstNodeConstructor;
  IfExp: SkulptAstNodeConstructor;
  ListComp: SkulptAstNodeConstructor;
  SetComp: SkulptAstNodeConstructor;
  DictComp: SkulptAstNodeConstructor;
  GeneratorExp: SkulptAstNodeConstructor;
  Yield: SkulptAstNodeConstructor;
  YieldFrom: SkulptAstNodeConstructor;
  Await: SkulptAstNodeConstructor;
  FormattedValue: SkulptAstNodeConstructor;
  JoinedStr: SkulptAstNodeConstructor;
  NameConstant: SkulptAstNodeConstructor;

  // Context types (used as constructor references, NOT instances)
  Load: SkulptAstCtx;
  Store: SkulptAstCtx;
  Del: SkulptAstCtx;

  // Other handler nodes
  ExceptHandler: SkulptAstNodeConstructor;

  // Operator nodes
  Add: SkulptAstCtx;
  Sub: SkulptAstCtx;
  Mult: SkulptAstCtx;
  Div: SkulptAstCtx;
  Mod: SkulptAstCtx;
  Pow: SkulptAstCtx;
  FloorDiv: SkulptAstCtx;

  [key: string]: any;
}

// AST node constructors take positional args and return a node object
type SkulptAstNodeConstructor = new (...args: any[]) => SkulptAstNode;

// Context types are constructor functions used as identity markers (not instantiated)
type SkulptAstCtx = (...args: any[]) => any;
