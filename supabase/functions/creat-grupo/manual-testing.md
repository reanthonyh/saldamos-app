# Probar `creat-grupo` (Edge Function)

Guía para poner a prueba la función `supabase/functions/creat-grupo` de dos formas:
automática (tests) y manual (contra el stack local o el proyecto desplegado).

## Qué hay en la carpeta

| Archivo | Rol |
| --- | --- |
| `index.ts` | Entry point de Deno: arma el cliente con `SUPABASE_URL` y la service key, y exporta `{ fetch }`. |
| `handler.ts` | Capa HTTP pura (método, CORS, JSON, códigos de estado). Sin imports de Deno ni de `npm:`, por eso se puede testear con Node. |
| `domain.ts` | Validación de entrada y generación del código de 6 caracteres. |
| `repository.ts` | Escritura en `groups` y `participants`, reintento por código duplicado y limpieza si falla el alta de participantes. |
| `domain.test.ts` | Tests de reglas de validación y del código. |
| `repository.test.ts` | Tests del repositorio con un cliente Supabase falso. |
| `handler.test.ts` | Tests del contrato HTTP completo (lo que ve el frontend). |

## 1. Tests automáticos

Requisito: **Node 24** (el que usa el repo). Node ejecuta TypeScript directo
(type stripping), sin `tsc` ni `ts-node`.

```bash
node --test "supabase/functions/creat-grupo/*.test.ts"
```

Resultado esperado: `pass 28`, `fail 0`.

En Node 22.6–22.17 hace falta agregar `--experimental-strip-types`.

Solo el handler (el contrato HTTP):

```bash
node --test "supabase/functions/creat-grupo/handler.test.ts"
```

Qué cubre `handler.test.ts`, sin base de datos:

- `OPTIONS` → `204`, cabeceras CORS y cuerpo vacío.
- `GET` → `405` con `{"error":"Método no permitido."}`.
- Body que no es JSON → `400` con `{"error":"El cuerpo de la petición no es JSON válido."}`.
- Nombre vacío → `400` con `{"error":"Ponle un nombre al grupo."}`.
- Nombres repetidos, ignorando mayúsculas y espacios (`Ana` / `ana `) → `400` con `{"error":"Quita los participantes repetidos: Ana."}`.
- Menos de dos participantes → `400` con `{"error":"Agrega al menos dos participantes."}`.
- Caso feliz → `201`, devuelve `{ group, participants }` y escribe la entrada ya normalizada (trim, participantes vacíos descartados).
- Fallo del repositorio → `500` con `{"error":"No se pudo crear el grupo."}`, sin filtrar el detalle interno, y lo registra con `console.error`.

Nota: `npm test` corre solo `tests/**/*.test.mjs` (frontend). Los tests de
`supabase/functions` se corren aparte, como arriba.

Opcional, para type-check real del código Deno (no está instalado en esta máquina):

```bash
deno check supabase/functions/creat-grupo/index.ts
```

## 2. Prueba manual contra el stack local

### Requisitos

- Docker Desktop corriendo.
- Supabase CLI: `npm i -g supabase` (o `npx supabase ...`).
- `supabase/config.toml`: si no existe, corré `supabase init` una vez. No toca
  `functions/` ni `migrations/`.

### Levantar el stack y servir la función

```bash
supabase start
supabase functions serve creat-grupo
```

`supabase start` aplica las migraciones de `supabase/migrations` en la base local
y luego imprime la `anon key`, la `service_role key` y la URL de Studio.

- Función: `http://127.0.0.1:54321/functions/v1/creat-grupo`
- Studio (para mirar la base): `http://127.0.0.1:54323`

`supabase functions serve` inyecta `SUPABASE_URL` y
`SUPABASE_SERVICE_ROLE_KEY` como secretos por defecto: no hace falta `.env`.
La función escribe con la service key, así que **el navegador nunca la usa**;
el cliente manda la `anon key`.

### Invocar la función

En PowerShell usá `curl.exe` (el alias `curl` apunta a `Invoke-WebRequest` y
rompe los flags). Copiá la `anon key` de `supabase status` o de la salida de
`supabase start`.

Caso feliz:

```powershell
curl.exe -i -X POST "http://127.0.0.1:54321/functions/v1/creat-grupo" `
  -H "Authorization: Bearer <ANON_KEY>" `
  -H "apikey: <ANON_KEY>" `
  -H "Content-Type: application/json" `
  -d '{\"name\":\"Viaje a Bariloche\",\"participants\":[\"Ana\",\"Beto\",\"Carla\"]}'
```

En bash:

```bash
curl -i -X POST "http://127.0.0.1:54321/functions/v1/creat-grupo" \
  -H "Authorization: Bearer $ANON_KEY" \
  -H "apikey: $ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{"name":"Viaje a Bariloche","participants":["Ana","Beto","Carla"]}'
```

Respuesta esperada: `HTTP/1.1 201`, `Content-Type: application/json` y
`{"group":{...},"participants":[...]}`.

### Casos de error a verificar a mano

| Prueba | Request | Respuesta esperada |
| --- | --- | --- |
| Nombre vacío | `-d "{\"name\":\"  \",\"participants\":[\"Ana\",\"Beto\"]}"` | `400` `{"error":"Ponle un nombre al grupo."}` |
| Nombres repetidos | `-d "{\"name\":\"Viaje\",\"participants\":[\"Ana\",\" ana \"]}"` | `400` `{"error":"Quita los participantes repetidos: Ana."}` |
| Un solo participante | `-d "{\"name\":\"Viaje\",\"participants\":[\"Ana\"]}"` | `400` `{"error":"Agrega al menos dos participantes."}` |
| Participantes vacíos | `-d "{\"name\":\"Viaje\",\"participants\":[\"Ana\",\"  \"]}"` | `400` `{"error":"Agrega al menos dos participantes."}` |
| JSON inválido | `-d "esto no es json"` | `400` `{"error":"El cuerpo de la petición no es JSON válido."}` |
| Método incorrecto | `-X GET` | `405` `{"error":"Método no permitido."}` |
| Preflight CORS | `-i -X OPTIONS` | `204` sin cuerpo, con `Access-Control-Allow-Origin: *` |

Verificá también el código generado: 6 caracteres en `[a-z0-9]`, sin `l`, `o`,
`0` ni `1` (el alfabeto los excluye para evitar confusiones al dictarlo).

### Verificar lo que quedó en la base

En el SQL Editor de Studio (`http://127.0.0.1:54323`), con el `code` que devolvió
la función:

```sql
select g.code, g.name, p.name as participant
from public.groups g
join public.participants p on p.group_id = g.id
where g.code = 'abc234'
order by p.created_at;
```

Esperado: una fila del grupo y una por participante, con el `name` ya recortado.

### Limpiar los datos de prueba

```sql
delete from public.groups where code = 'abc234';
```

Ese `delete` cascada a `participants`, `expenses`, `expense_shares` y
`settlements`. Si tira `23503`, la migración
`20261205182952_defer_participant_foreign_keys.sql` no está aplicada: es
justamente lo que esa migración arregla.

Para apagar todo:

```bash
supabase stop
```

### Verificar el índice único de participantes

La función ya rechaza los repetidos antes de escribir, así que el índice
`participants_group_id_name_key` solo se puede comprobar por SQL. En Studio,
usando el `id` del grupo que devolvió la función:

```sql
insert into public.participants (group_id, name)
values ('<GROUP_ID>', 'Ana'), ('<GROUP_ID>', 'ana ');
```

Esperado: `23505 duplicate key value violates unique constraint "participants_group_id_name_key"`.
Si el insert pasa, la migración `20261205192011_unique_participant_names.sql` no
está aplicada.

## 3. Prueba manual contra el proyecto desplegado

```bash
supabase login
supabase link --project-ref <PROJECT_REF>
supabase functions deploy creat-grupo
```

Misma llamada, contra `https://<PROJECT_REF>.supabase.co/functions/v1/creat-grupo`
con la URL y la `anon key` del dashboard (Project Settings → API). Los secretos
`SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` los inyecta la plataforma; no hay
que configurarlos.

## 4. Problemas comunes

| Síntoma | Causa / solución |
| --- | --- |
| `Cannot connect to the Docker daemon` | Docker Desktop no está corriendo. |
| `Cannot find project ref` o falta `config.toml` | Corré `supabase init`. |
| `401 Invalid JWT` | La función verifica JWT: mandá la `anon key` local en `Authorization: Bearer` y en `apikey`. |
| `json: cannot unmarshal` o el body llega vacío | Comillas del payload mal escapadas. En PowerShell es más simple escribir el body en un archivo y usar `-d "@body.json"`. |
| `port is already allocated` (54321) | Ya hay otro stack local levantado: `supabase stop` antes de volver a empezar. |

## 5. Qué no se puede probar a mano

El rollback de `repository.ts` (si falla el alta de participantes, se borra el
grupo) no es alcanzable desde HTTP: la validación descarta antes cualquier
participante que pueda violar un constraint. Ese camino queda cubierto solo por
`repository.test.ts`.
