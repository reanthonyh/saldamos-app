# Plan: estilos Tailwind que no aparecen en la UI

## Objetivo
Identificar por qué algunas utilidades Tailwind no se reflejan en la interfaz y corregir la causa sin alterar el comportamiento.

## Contexto comprobado
- `vite.config.ts` ya registra `@tailwindcss/vite`; `src/index.css` importa `tailwindcss`.
- La causa aún no está confirmada: distinguir entre utilidades no generadas, reglas sobrescritas y valores de tokens ausentes.
- Alcance inicial: reproducir el problema en `BalanceSummary.tsx` y comprobar si afecta a otros componentes.

## Plan y tareas
1. [X] Reproducir y anotar las clases afectadas, estado de pantalla y entorno (desarrollo/producción).
2. [X] Comparar el JSX con el CSS generado; revisar detección de fuentes Tailwind, clases dinámicas, cascada y variables CSS.
3. [ ] Aplicar el cambio mínimo a la causa confirmada; evitar dependencias o configuración redundante.
4. [ ] Verificar CSS generado y estilos visibles en los estados loading, error y ready.
5. [ ] Ejecutar `npm run build`, `npm test` y `npm run lint`; registrar el resultado.

## Criterios de aceptación
- Las clases afectadas generan reglas y se aplican en la UI donde corresponde.
- Los tokens y estilos de otros estados/componentes no presentan regresiones.
- Build, pruebas y lint pasan.

## Puerta antes de implementar
RDD está habilitado: requerir issue aprobado, reproducción en `main` y revisión de conflictos con PR existentes antes de modificar código.

**Estado:** plan pendiente; este documento no implementa cambios de código.