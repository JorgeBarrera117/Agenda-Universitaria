# Claude Code: Agenda Universitaria

Las reglas del proyecto están en AGENTS.md (se importan aquí para no duplicarlas):

@AGENTS.md

## Notas para Claude Code
- Punto de partida: [docs/HANDOFF.md](docs/HANDOFF.md). Mapa: [docs/architecture/project-map.md](docs/architecture/project-map.md).
- Responde al usuario en español.
- Los commits terminan con la línea `Co-Authored-By` que indique el entorno.
- Probar la app web: `npm run dev` (puerto 5173). Para la de escritorio, usa un perfil temporal: `NODE_ENV=development electron electron/main.cjs --user-data-dir=<carpeta temporal>`.
- Publicar es público: pide confirmación explícita al dueño antes de `gh release create` y antes de tocar `public/version.json`.
