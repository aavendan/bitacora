# bitacora

La pantalla de mantenimiento consulta el endpoint JSON de Firebase
Realtime Database. Usa el recorrido con la fecha más reciente y muestra el último
registro por tipo para kilometraje y gastos, relacionando `tipo` con `short`.
La diferencia es el kilometraje de mantenimiento menos el del último recorrido;
los días son los días naturales transcurridos desde la fecha del gasto hasta hoy.
Si hay varios registros del mismo tipo y fecha, se usa el de clave Firebase mayor.
Los datos se cargan al entrar en la pantalla y se puede reintentar si falla la consulta.
En «Nuevo» se selecciona un tipo y se ingresa al menos uno de los valores: días,
kilometraje o dólares. Al guardar se crea un registro en `mantenimiento` con
la fecha local actual y los campos indicados, usando cadenas como en Firebase.
En «Tipo» se crea un registro en `tipo` con `nombre` y `short` (nombre en
minúsculas sin espacios). Antes de guardarlo se comprueba que el código no exista.
El menú principal permite consultar «Bitácora», con filtro mensual y paginación
de recorridos, y registrar en «Recorrido» una fecha y un kilometraje. Los nuevos
registros se guardan en `registro` con fecha en formato `MM/DD/YYYY` y kilometraje
como cadena.