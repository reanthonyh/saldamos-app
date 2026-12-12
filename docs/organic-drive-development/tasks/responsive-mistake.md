# ODD: Adaptación responsive

- **Problema:** Códigos largos de grupos recientes podían ensanchar la página; otros nombres extensos podían desbordar encabezados, transferencias y diálogos.
- **Alcance:** Inicio, encabezado del grupo, saldos, liquidaciones y diálogos. Solo presentación Tailwind; sin cambios funcionales o de API.
- **Cambios:** Se habilitó el ajuste de texto y columnas flexibles para códigos, nombres, importes, archivos y comprobantes.
- **Validación:** `npm run build`, `npm test` (30 pruebas) y `npm run lint` aprobados. Prueba visual a 320, 375, 768 y 1280 px con código de 64 caracteres y nombres largos: sin desbordamiento horizontal.
- **Estado:** Implementado; listo para revisión.