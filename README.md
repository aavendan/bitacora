# bitacora

La pantalla de mantenimiento consulta en modo lectura el endpoint JSON de Firebase
Realtime Database. Usa el recorrido con la fecha más reciente y muestra el último
registro por tipo para kilometraje y gastos, relacionando `tipo` con `short`.
La diferencia es el kilometraje de mantenimiento menos el del último recorrido;
los días son los días naturales transcurridos desde la fecha del gasto hasta hoy.
Si hay varios registros del mismo tipo y fecha, se usa el de clave Firebase mayor.
Los datos se cargan al montar la pantalla y se puede reintentar si falla la consulta.