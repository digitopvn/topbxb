// The TOPBXB mark for browser tabs and home screens. The PNG files show the same mark on brand green
// with room for a round mask.
const mark = 'M1 1h28v7H18v21h-7V8H1zM1 12h6v12H1zm22 0h6v12h-6z'
// Raise this when the mark changes, because browsers keep each version for a year.
const version = '1'
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30"><path fill="#086749" d="${mark}"/><style>@media(prefers-color-scheme:dark){path{fill:#4fd1a0}}</style></svg>`
const png = {
  'icon-180.png':
    'iVBORw0KGgoAAAANSUhEUgAAALQAAAC0BAMAAADP4xsBAAAAMFBMVEX////9/v37/Pzi7eqEs6SDsqMzgmkMakwKaEsJZ0kIZ0oIZ0kHZ0gDY0UAXz8AXDu2xuvSAAAB4ElEQVR42u3bMUvDQBQH8F6jjjUXd1GL3cTQzE7ioJsgfgCH4gdxdnDSSXRUP4GCuGsRRDe1LZ0q2EZRcdCeS3NJmlx771RK4d8pF9Jf7l5y9/JSys4y//XJZkCDBg0aNGjQoEGDBg0aNOiB0CPpu698gsEWCfT3pk2g29uuPn134ut3m7Gduj79en9B6PWYTaAzzszvr5did7Nd1Q/IKKYMaNCgQYOmZBle47G2CLMw6072jJbAWhVlZ0QrkXYpdK5QiO/42hdBH62NRHKsEui51fio2VbkqWO3+xFFnNv6NDuKt99EBGocdB9dpMTaizdvPiIN28OUAT2cy1NZdYdHyoxroykj1uXUfVBVHlYpeRIN+nZPrjjL4256JTW5JE9ySCg4Xp6DiGRXVAGxy2a1DJ/2O+uc+jI5wiwVdBb8XnRLoJYBDRo0aNCgQYMGDXrAFRhjvO+puVlVICr9R9WUtQyJdoqdWqbHgPNBry0KvfA5G2zmXEXZWFuT23WzkvRR1en3UiJ6WgG59PsW0uJYDsCl0HmNm8vDbAQNerhTQSI18PCt+x/Tokn9hu6B841S2Khp0kzvfwUTU+EA0n8ZMA7I06n+YkqkLQ9TBjRo0KBBgwYNGjRo0KBBDw39A/BWYdQXsE5FAAAAAElFTkSuQmCC',
  'icon-192.png':
    'iVBORw0KGgoAAAANSUhEUgAAAMAAAADABAMAAACg8nE0AAAAMFBMVEX////+//79/v37/Pzb6eSEs6Q4hW0MakwLaUsJaEoJZ0kIZ0oIZ0kDY0QAXz8AXDstYEESAAABsklEQVR42u3bTUrDUBDA8fRrJxpx485QdOWihZbiooKgGy/gEVzqNTyD3kDBE3gEF0EQRLAnsDbiSrCNm5qkiZPM2AZE/11NHpP3e0l4ZKallVun3E/VAQAAAAAAAAAAAAAAAAAAAPg9QF0YH18bJ9pq24D7MyPw+GYCPnaOjMB6q20Bwo0rI3AS2G6R0yn5ITv+2DSPx0YDAAAAAPifdZHjhamBQSJuZtJdM/CUt6xBdqhvAyrBQXro2Y+X2/2m0HFNQP3hMjXyfuhGlY+7fZqZ7sVYFy2lCq+wNXN0kSlT1jwbUEsVXuPl2ek6bDQAgIV2mVL/qMtSdJlS/6jLUnSZUv+oy1J0mVL/qMuas8vs/Pghx12ml3d6cRYbDQAAAAAAAAAAAAAAYO5G3HEn02A17/TiLBEYfgWj3RygOEsEuqHmBhRnCUDjbj+O96STNVnSFTSOo3AkL0+RJQGTG003r8iSgKrqqwRFFjsZAABgnjdadinNIHqPlQJM/DjuLx6oBb1efLSiv4aK+g9vyd8vh68l3KLzRLzplXAFbDQAAAAAAAAAAAAAAAAAAIA/AHwCRANXq7PgblEAAAAASUVORK5CYII=',
  'icon-512.png':
    'iVBORw0KGgoAAAANSUhEUgAAAgAAAAIABAMAAAAGVsnJAAAAMFBMVEX////+/v79/v32+fidwrZHjngTblILaUsJaEoJZ0kIZ0oIZ0kHZ0gDY0QAXz8AXDuvtUlkAAAD80lEQVR42u3dv2oUQRgA8N27sxLNirGwu5hgeQSFYGERIWCtoKWlT+ATiA9g7ROIAbHV2Cs2SrA0fzpBQfYMFmLc9Ql2l/EmO8nlN+03ezPf72Znr5i9L9/KTncbZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHIs2mvH6L/upE1hPClDfLhIDVB+TAmxvlqnv4UdlSoCf318lBlg7lxQgG1w55ZtgVaXdBYtFj0EAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAALIswsvTQW9Pd71onC+dOIBqN+Zs6vBPW0wLcP7SvSCul3X7croTvgQPkgJM7hYBvfMnXT2eT4OXYNq/0Mhf7wf0PlN29fj2NDiB9bR7wMpKQOftr109ig2PQQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACB6m/V8wE7ZHLs4jjTJv5+aY8PVtABr4//DCWq/HjbHUleZedeS5OXJapT8D2/cb7mHHx+kBJgevm0OPoi1AhZaBrlaJAXoqcrMcvPpuiLxJthSZWYcD2CvasxflRkAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABgftvMlaZ6KTW1VB9bgGq3OXYz2ix3ji6BGa9fGG00B+siUv7TlkEGZVKAya1xy/dWRlql71+0LMG09QazD2+aY9EqTp591hxLXXFyuY+denjdYxAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEN5G/Q53ofXYdz6Ye4Afx2o2CYbsOPOazznA5Pewo8fn3gHyrV633HF7vN6b81vgz2bH13FtzgGO8ty73wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAATnb7BwmSXyv+M/LkAAAAAElFTkSuQmCC',
}

export function iconFile(asked: string, name: string) {
  if (asked !== version) return null
  if (name === 'icon.svg') return { type: 'image/svg+xml', body: svg }
  const data = Object.hasOwn(png, name) && png[name as keyof typeof png]
  return data ? { type: 'image/png', body: Uint8Array.from(atob(data), (char) => char.charCodeAt(0)) } : null
}

// Lets a phone keep the workspace on its home screen. It holds no organization data.
export const manifest = (vi: boolean) => ({
  id: '/app',
  name: 'TOPBXB',
  short_name: 'TOPBXB',
  description: vi
    ? 'Công việc, lịch hẹn và chăm sóc khách hàng của nhóm.'
    : 'Your team’s tasks, calendar and customer follow-ups.',
  lang: vi ? 'vi' : 'en',
  start_url: '/app',
  scope: '/',
  display: 'standalone',
  background_color: '#f3f6f4',
  theme_color: '#f3f6f4',
  icons: [
    { src: `/icons/${version}/icon-192.png`, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: `/icons/${version}/icon-512.png`, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
})

// MCP clients show the mark beside the server name.
export const iconLinks = (site: string) => [
  { src: `${site}/icons/${version}/icon-192.png`, mimeType: 'image/png', sizes: ['192x192'] },
  { src: `${site}/icons/${version}/icon.svg`, mimeType: 'image/svg+xml', sizes: ['any'] },
]

// The same head tags on the workspace and on every hosted page.
export const headIcons = (vi: boolean) => `<link rel="icon" href="/icons/${version}/icon.svg" type="image/svg+xml">
    <link rel="apple-touch-icon" href="/icons/${version}/icon-180.png"><link rel="manifest" href="/app.webmanifest?lang=${vi ? 'vi' : 'en'}">
    <meta name="theme-color" content="#f3f6f4" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0c1210" media="(prefers-color-scheme: dark)">`
