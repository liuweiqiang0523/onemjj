export function isPublicIP(ip:string):boolean;
export function classify(status:number):string;
export function collectLinks(value:unknown):string[];
type ResponseData = {
  status: number;
  body?: string;
  headers?: Record<string, string>;
};
type Finding = {category: string; note: string};
type Row = Finding & {
  url: string;
  finalURL: string;
  checkedAt: string;
  status: number | null;
  result: string;
  sources: string[];
};
type Summary = {total: number; counts: Record<string, number>; categoryCounts: Record<string, number>};
export function assessResponse(response: ResponseData): Finding;
export function requestPublic(raw: string, redirects?: number, limited?: Set<string>): Promise<ResponseData & {body: string; finalURL: string}>;
export function checkLink(url: string, sources: string[], request?: (url: string) => Promise<ResponseData & {finalURL: string}>): Promise<Row>;
export function summarize(results: Row[]): Summary;
export function markdown(report: Summary & {results: Row[]; checkedAt: string; sourceErrors: {source: string; error: string}[]}): string;
