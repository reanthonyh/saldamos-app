# Propuesta reducida: MVP en 3 semanas

## Presupuesto de tiempo

Asumo 2.5 h de lunes a viernes y 4 h los sábados:

- Por semana: 2.5 × 5 + 4 = **16.5 h por persona**
- Por proyecto: 16.5 × 3 = **~50 h por persona**
- Equipo: **~150 h en total**

Con eso, el alcance debe caber en unas 100 h y dejar margen para aprender Supabase y resolver problemas.

## Alcance MVP

**Entra (5 funcionalidades):**

1. **Crear grupo y agregar participantes.** Sin login: el grupo se identifica con un código corto en la URL.
2. **Registrar gasto** con descripción, monto, quién pagó y entre quiénes se divide (partes iguales).
3. **Lista de gastos** del grupo, con opción de eliminar.
4. **Saldos por persona** (lo que pagó menos lo que le corresponde).
5. **Liquidación** con la lista de transferencias para saldar las cuentas.

**Fuera del MVP:** montos personalizados, edición de gastos, multimoneda, cuentas de usuario, exportación, filtros, notificaciones, diseño responsive avanzado y pruebas end-to-end. Declararlo así en la propuesta muestra que el recorte fue una decisión, no un descuido.

## Reglas de negocio (specs en `odd/tasks`)

- Los montos se guardan en **centavos enteros**, nunca en decimales flotantes.
- Un gasto debe tener monto mayor que 0 y al menos un participante en la división. El pagador puede o no estar incluido.
- **Reparto:** monto ÷ n participantes. El centavo sobrante va al primer participante por orden de inserción, de forma determinista.
- **Saldo** = pagado − consumido. La suma de todos los saldos siempre es 0.
- **Liquidación:** algoritmo greedy (el mayor deudor paga al mayor acreedor, y se repite). Garantiza como máximo n−1 transferencias y deja todos en cero. **Ojo:** no siempre produce el mínimo absoluto de transferencias. Hallar ese mínimo es un problema difícil en general, así que el criterio de éxito debe hablar de "n−1 o menos", no de "mínimo". Conviene aclararlo en la propuesta.

## Arquitectura

**Frontend (React + Vite + TypeScript):** dos vistas. Una para crear o entrar a un grupo, y otra para el grupo, con participantes, gastos, saldos y liquidación.

**Supabase:**
- **PostgreSQL** con cuatro tablas: `groups`, `participants`, `expenses` y `expense_shares`.
- **Edge Functions:**
  - `add-expense`: valida los datos y calcula los repartos en centavos.
  - `settle-group`: calcula saldos y transferencias.
- **Lecturas:** directas desde React con `supabase-js`. **Escrituras:** a través de las Edge Functions, que concentran la lógica de dinero.
- **Seguridad:** RLS con políticas simples. Como no hay login, cualquiera con el código puede ver el grupo. Declararlo como limitación conocida.

Poner la lógica de dinero en las Edge Functions tiene dos ventajas: justifica el uso de Edge Functions dentro del requisito del curso, y deja la parte más delicada aislada y testeable.

## Distribución del equipo

- **Persona A (backend):** esquema SQL, Edge Functions y sus tests (Deno test).
- **Persona B (frontend):** React, rutas, formularios e integración con `supabase-js` (Vitest para los componentes clave).
- **Persona C (harness y calidad):** `AGENTS.md` con el mini-ODD, documento `odd/tasks`, skill de reglas de dinero, README con la declaración de IA, y coordinación de commits e integración.

Conviene rotar roles en algunas tareas, para que los tres conozcan todo el sistema.

## Cronograma

| Semana | Foco | Entregables |
|---|---|---|
| **1** | Fundamentos | Repo, `AGENTS.md`, specs v1, esquema SQL, scaffold de React, `add-expense` con tests |
| **2** | Núcleo | Crear grupo, registrar y listar gastos, saldos, `settle-group` con tests |
| **3** | Cierre | Liquidación en la UI, deploy, pruebas manuales, bugs, README, demo |

**Congelamiento de funcionalidades:** al final de la semana 2. La semana 3 solo sirve para pulir, corregir y documentar.

## Unidades de trabajo y estimación

| # | Unidad de trabajo | Horas est. |
|---|---|---|
| T1 | Setup del repo, Vite + React, Supabase local, `AGENTS.md` | 8 |
| T2 | Specs en `odd/tasks` y esquema SQL | 6 |
| T3 | Edge Function `add-expense` + tests | 12 |
| T4 | Crear grupo y participantes (datos + UI) | 12 |
| T5 | Registrar y listar gastos (UI) | 14 |
| T6 | Edge Function `settle-group` + tests | 12 |
| T7 | Vista de saldos y transferencias | 8 |
| T8 | Skill de reglas de dinero y hook que corre tests | 4 |
| T9 | Integración, deploy y pruebas manuales | 10 |
| T10 | README, declaración de IA, log y demo | 8 |
| | **Total estimado** | **94 h** |

Quedan unas 30 h de margen (~25%), que son necesarias porque Supabase y las Edge Functions suelen tomar más tiempo de lo previsto.

## Riesgos

- **Curva de aprendizaje de Supabase y Edge Functions.** Mitigación: hacer T1 y T3 en los primeros dos días.
- **Problemas de deploy de las Edge Functions.** Mitigación: si se atascan, mover el cálculo al frontend en TypeScript, reutilizando los mismos tests. Esa decisión debe tomarse antes de la mitad de la semana 2.
- **Crecimiento del alcance.** Mitigación: la lista de "fuera del MVP" se respeta y cualquier idea nueva va a un backlog.

## Criterios de éxito

- Un grupo de 4 personas registra 5 gastos con divisiones parciales y ve saldos correctos.
- Los tests pasan y cubren: suma de saldos igual a cero, redondeo de centavos, grupo de una sola persona y gasto de 0 rechazado.
- La liquidación deja todos los saldos en cero con n−1 transferencias o menos.
- El historial de commits muestra una secuencia por unidad de trabajo.
- El README declara el uso de IA y explica cómo ejecutar la app.

Si quieres, puedo redactar ahora la propuesta formal para el docente con este alcance, o escribir el `AGENTS.md` con el mini-ODD para que el equipo arranque en el primer día.

