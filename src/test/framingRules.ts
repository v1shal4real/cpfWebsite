/** What no visible text may contain: shared by every test that scans rendered wording. */

/** Advice, a verdict on the figures, or a suggested action. */
export const ADVICE =
  /\b(should|ought|recommend\w*|we suggest|suggested|advis(e|able)|best|better|worse|good|bad|smart|wise|optimal|ideal|on track|enough|afford\w*|cheap\w*|lose|losing|loss|gain\w*|benefit\w*|penalt\w*|waste\w*|save more|consider|top up|invest(ing|ment)? in)\b/i;
/** Named lenders, insurers or products: no comparison or placement. */
export const PRODUCTS =
  /\b(DBS|POSB|OCBC|UOB|Maybank|HSBC|Standard Chartered|Citibank|Citi|CIMB|RHB|Bank of China|Syfe|Endowus|StashAway|Income|Great Eastern|Prudential|AIA)\b/;
