export function area(country:string,input:string):string;
export const staples: Record<string,string>;
export function searchFlyers(country:string,code:string,query:string,group?:string):Promise<Array<Record<string,unknown> & {id:number;price_minor:number;source_url:string;product_name:string;retailer:string;food_group:string;verified_at:string;expires_at:string;unit_label:string}>>;
