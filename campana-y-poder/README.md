# Campaña y Poder

Juego de estrategia política por turnos (tablero estilo Monopoly + recursos, debates y corrupción) con el
look pixel art de MESA QUEST / Kingdom of Rivalry (Press Start 2P + VT323, sprites como filas ASCII + paleta).

- **Entregable:** `index.html` (un solo archivo; React 18 + Tailwind por CDN, el código del juego va dentro).
  Ábrelo en el navegador, hace falta internet para las librerías y las fuentes.
- **Fuentes legibles:** `src/*.tsx` (datos, sprites, motor, IA, interfaz). `npm run build` las empaqueta en `index.html`.
- **Pruebas:** `npm run sim` (400 partidas de bots sin interfaz, comprueba invariantes) y `npm run typecheck`.

```powershell
npm install
npm run build
```
