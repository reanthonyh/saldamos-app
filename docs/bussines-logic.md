# Reglas de negocio

## 1. Problema

Quién puede crear, eliminar o administrar los gastos y qué pasa si una persona
se enferma, abandona el viaje, pierde el celular o se lo roban.

Los participantes se nombran dentro del grupo y el creador aparece como líder.
Sin embargo, el MVP no tiene inicio de sesión: el nombre de una persona no
demuestra su identidad. Tener el código permite entrar y realizar operaciones
normales, mientras que el liderazgo define solo permisos administrativos.

## 2. Límite del MVP

Sin login, el sistema no puede autenticar a ninguna persona ni garantizar por
completo quién realizó una acción. El código del grupo permite entrar y tiene
permisos compartidos para operar gastos.

El nombre seleccionado como creador o pagador es una referencia al
participante, no una credencial. Por eso:

- Cualquier participante puede registrar gastos.
- Cualquier participante puede eliminarlos.
- Solo el líder puede regenerar el código o delegar su liderazgo.
- El líder no puede impedir que los demás participen en gastos.

## 3. Gestión de gastos

### Operaciones compartidas

Cualquier persona con el código puede:

- Crear gastos.
- Seleccionar el pagador y las personas incluidas en el reparto.
- Eliminar cualquier gasto existente.

Antes de eliminar, se muestra:
"¿Eliminar este gasto? Los saldos se recalcularán."

La libertad compartida se controla por confirmación y registro visible, no
por privilegios individuales:

- Toda eliminación requiere confirmación.
- El gasto muestra descripción, pagador, monto, participantes y fecha.
- Cada integrante puede modificar sus propios gastos.
- El registro también puede mostrar quién seleccionó su eliminación.
- Eliminar recalcula saldos y liquidación inmediatamente.
- Una eliminación no puede dejar gastos, repartos o saldos inconsistentes.

Estas reglas permiten que el grupo siga funcionando sin depender de que el
líder esté disponible.

### Operaciones administrativas

Solo el líder puede:

- Regenerar el código del grupo.
- Delegar el liderazgo a otro participante.
- Cancelar una delegación que aún no haya sido aceptada.

Los demás participantes no pueden cambiar el código ni la administración del
grupo.

## 4. Casos límite

- El líder se enferma o se va del viaje.
- El líder pierde el celular o alguien usa su teléfono.
- Alguien registra un gasto que no le corresponde.
- Un gasto se registra con el pagador equivocado.
- Alguien elimina un gasto ya usado en un cálculo.
- Se filtra el código del grupo.

### Soluciones

- **Líder ausente:** el grupo continúa operando. Cualquier participante puede
  crear y eliminar gastos.
- **Celular perdido o robado:** solo el líder puede regenerar el código. Antes
  de abandonar el dispositivo, debe tener disponibles las personas
  participantes y el método acordado para recuperar su control.
- **Código robado o compartido fuera del grupo:** el líder lo puede regenerar.
  Los dispositivos con el código anterior pierden acceso a nuevas operaciones
  o deben volver a entrar con el código nuevo.
- **Uso del teléfono del líder por otra persona:** por falta de autenticación
  no puede saberse quién usa el dispositivo. Para reducir este riesgo, el líder
  debe proteger el teléfono y la sesión. El acceso compartido no permite a
  quien usa el dispositivo regenerar el código a menos que exista una credencial
  administrativa.
- **Delegación:** si el líder no podrá continuar, puede delegar el liderazgo
  antes de perder el acceso. Mientras no exista login, la delegación debe
  confirmarse dentro del grupo y por el participante seleccionado.
- **Pérdida permanente sin delegación:** el grupo conserva todos los gastos,
  saldos y participantes, pero no tendrá administración hasta asignar un nuevo
  líder. Una asignación manual por otros participantes puede quedar fuera del
  MVP; operar gastos seguirá disponible con el código vigente.
- **Gasto registrado por la persona equivocada:** la vista previa confirma
  pagador y participantes antes de guardar. Después de guardado, el gasto puede
  eliminarse y registrarse nuevamente.
- **Pagador incorrecto:** corregirlo antes de guardar permite recalcular. Si ya
  fue guardado, eliminarlo con confirmación y registrar uno nuevo.
- **Eliminación usada en un cálculo:** la operación elimina el gasto y sus
  repartos, recalcula los saldos y recalcula la liquidación.
- **Acciones simultáneas:** todas las escrituras pasan por una operación
  central que valida el código del grupo y el gasto antes de modificar datos.
- **Gasto no reconocido:** se conserva creador seleccionado, pagador, monto,
  participantes, fecha y descripción para identificar el origen del registro.

Para que la regeneración no produzca inconsistencias:

- Existe una sola persona que conserva el derecho administrativo: el líder.
- La regeneración invalida el código anterior.
- La interfaz impide mostrar el código nuevo a participantes sin permiso.
- Al entrar, cada operación vuelve a validar el código actual del grupo.
- El código no debe utilizarse como autenticación para decidir quién es una
  persona.

## 5. Decisión

Se adopta un modelo mixto para el MVP:

- Permisos compartidos: todos pueden crear y eliminar gastos.
- Confirmación obligatoria para eliminar.
- Permisos administrativos: solo el líder puede regenerar el código o delegar
  el liderazgo.
- El nombre seleccionado como creador se registra como información visible,
  no como identidad autenticada.
- Si se pierde el liderazgo, el liderazgo puede delegarse si ocurrió antes de
  perder el acceso; si no ocurrió, el grupo sigue operando con gastos compartidos
  pero queda sin administración hasta definir recuperación en una versión
  posterior.
- No se implementa edición completa de gastos ni inicio de sesión en el MVP.

Esta separación evita que todos puedan cambiar el acceso del grupo mientras
permite que el trabajo diario continúe aunque el líder no esté disponible.

Una versión posterior puede agregar inicio de sesión, recuperación por correo,
usuarios vinculados a participantes y sustitución segura del líder.

## 6. Impacto

- Pantallas afectadas (`screens.md`).
- Campos de la Edge Function `add-expense`, por ejemplo `created_by`.
- Operación administrativa para regenerar código.
- Operación administrativa para delegar liderazgo.
- Pruebas de permisos compartidos y administrativos.

### Pantallas

- Inicio: cualquier persona puede entrar con el código actual.
- Encabezado del grupo: solo el líder ve las acciones administrativas.
- Agregar gasto: muestra pagador, participantes y vista previa.
- Gastos: muestra quién seleccionó cada registro y pide confirmación antes de
  eliminar.
- Saldos y Liquidar: recalculan automáticamente después de guardar o eliminar.
- Confirmación de eliminación: mantiene el texto
  "¿Eliminar este gasto? Los saldos se recalcularán."

### API

- `add-expense` recibe creador seleccionado, pagador, monto, descripción y
  participantes.
- La operación de eliminar requiere pertenecer al grupo y elimina el gasto con
  sus repartos dentro de una transacción.
- La operación de regenerar código requiere comprobar que quien la solicita es
  el líder administrativo actual.
- La operación de delegar liderazgo requiere la aceptación del nuevo líder.
- Las funciones no deben asumir que `created_by` demuestra identidad.
- Las respuestas conservan los datos del formulario ante errores del servidor.

### Pruebas

- Cualquier participante puede crear y eliminar gastos mientras tenga el
  código actual.
- Eliminar un gasto recalcula sus repartos y deja la suma de saldos en cero.
- Solo el líder puede solicitar la regeneración del código.
- Regenerar el código invalida el código anterior.
- Solo el líder puede delegar el liderazgo.
- Si el líder delega correctamente, el nuevo líder puede administrar el código
  y el líder anterior pierde esa capacidad.
- No se puede guardar un gasto de cero o sin participantes.
- Cancelar una eliminación no modifica datos.
