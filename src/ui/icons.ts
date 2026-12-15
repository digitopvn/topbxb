export const symbols = {
  work: 'M9 4h6v4H9zM8 6H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2m-8 8 3 3 5-6',
  projects: 'M3 6a2 2 0 0 1 2-2h5l3 3h6a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  customers: 'M4 21V3h12v18M4 21h17V10h-5M8 7h4M8 11h4M8 15h4',
  team: 'M2 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M9 10a3.5 3.5 0 1 1 0-7 3.5 3.5 0 1 1 0 7M16 4a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5v2',
}
export const extraSymbols = {
  calendar:
    'M6 3v3m12-3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3 8h.01M12 13h.01M15 13h.01M9 17h.01M12 17h.01',
  crm: 'M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14M4 19h16M8 7h8M8 11h5M8 15h8',
  sales: 'M4 19V5m0 14h16M8 16v-4m4 4V8m4 8v-6',
  finance:
    'M3 8v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5a2 2 0 0 1 0-4h12v4m4 4h-5a2 2 0 0 0 0 4h5',
  people: 'M4 20v-1a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v1M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  settings: 'M3 6h4m4 0h10M3 17h10m4 0h4M7 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m6 11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
}

export const iconPaths: Record<string, string> = {
  ...symbols,
  ...extraSymbols,

  list: 'M4 6h.1M4 12h.1M4 18h.1M9 6h11M9 12h11M9 18h11',
  board: 'M3 4h18v16H3zM9 4v16m6-16v16',
  timeline: 'M3 4v16h18M6 7h7m-3 5h9m-5 5h7',
  person: 'M7 20H4v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2H7ZM16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
  prev: 'M14 6l-6 6 6 6',
  next: 'M10 6l6 6-6 6',
  check: 'm5 12 4 4L19 6',
  todo: 'M5 12h14',
  progress: 'M4 12h16M12 4v16',
  block: 'M6 6l12 12M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  late: 'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  close: 'M6 6l12 12M18 6 6 18',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z',
  more: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
  swap: 'm8 9 4-4 4 4m-8 6 4 4 4-4',
  language: 'M3 5h11M8 3v2m3 0C10 10 7 14 3 16m2-8 5 6m2 7 5-13 5 13m-8-4h6',
  dark: 'M20.8 13.5A9 9 0 0 1 10.5 3.2a9 9 0 1 0 10.3 10.3Z',
  light:
    'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  system: 'M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1ZM12 16v4m-4 0h8',
  logout: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  edit: 'm5 15 11-11a2.8 2.8 0 0 1 4 4L9 19l-5 1 1-5ZM14 6l4 4',
  files: 'M13 3H5v18h14V9Zm0 0v6h6M9 13h6m-6 4h4',
  bell: 'M18 9a6 6 0 1 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8M10 20q2 2 4 0',
  info: 'M12 8h.01M12 12v4m9-4a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  reload: 'M20 11a8 8 0 1 0-1 6M20 5v6h-6',
}
export function glyph(key: string) {
  return `<svg class="ui-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${iconPaths[key]}"/></svg>`
}
