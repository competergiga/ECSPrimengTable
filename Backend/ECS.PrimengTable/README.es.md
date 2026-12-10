> Versión en español. [Read in English](README.md).

# ECS PrimeNG table

Este paquete NuGet, `ComPeter.PrimeNGTable`, contiene un fork de ECS PrimeNG Table.
Para consultar la documentación completa, las instrucciones de uso, los ejemplos y las actualizaciones, visita la rama de publicación del repositorio de ComPeter:
[https://github.com/competergiga/ECSPrimengTable/tree/Angular19-publish](https://github.com/competergiga/ECSPrimengTable/tree/Angular19-publish)

> **Nota:** Consulta el README de GitHub para obtener instrucciones detalladas sobre cómo integrar y utilizar este componente en tus proyectos.

## Opciones responsive

Los menús de cabecera y fila son opcionales y están desactivados por defecto. Actívalos con `responsive.headerMenu` y `responsive.rowMenu`. El atributo opcional `VisibleOnlyIn` del DTO define la visibilidad inicial por tamaño y mantiene las columnas disponibles en el selector.

Consulta [configuración, prioridades y ejemplos](../../README.es.md#10-menús-adaptables-y-visibilidad-inicial-de-columnas).

## Menú contextual de fila (8.3.0 / frontend 19.3.0)

El frontend puede enviar `POST` al endpoint definido en `contextMenu.url` con `{ rowID, value }`. Este endpoint pertenece a la aplicación consumidora, no se registra automáticamente mediante NuGet. Valida permisos, valores permitidos y estado actual del registro antes de guardar. Devuelve, por ejemplo, `204 No Content` para que la tabla recargue la página actual, o un error HTTP si la operación no se puede ejecutar.

La aplicación de ejemplo incluye `Test/RowContextMenu` y peticiones en `Backend/ECSPrimengTableExample/RowContextMenu.http`. Consulta la [guía con configuración, condiciones y captura](../../README.es.md#menú-contextual-por-fila). La demo modifica datos; no implementa autorización para producción.
