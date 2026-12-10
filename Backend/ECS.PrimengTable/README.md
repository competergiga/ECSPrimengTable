# ECS PrimeNG table

This NuGet package contains ECS PrimeNG table.  
For full documentation, usage instructions, examples, and updates, please visit the official GitHub repository:
[https://github.com/competergiga/ECSPrimengTable/tree/Angular19-publish](https://github.com/competergiga/ECSPrimengTable/tree/Angular19-publish)

> **Note:** Make sure to check the GitHub README for detailed guidance on how to integrate and use this component in your projects.
## Responsive options

Header and row menus are optional and disabled by default. Enable `responsive.headerMenu` and `responsive.rowMenu`. The optional DTO attribute `VisibleOnlyIn` sets initial visibility by viewport while keeping columns available in the selector.

See [configuration, precedence and examples](../../README.md#10-responsive-menus-and-initial-column-visibility).

## Row context menu (8.3.0 / frontend 19.3.0)

The frontend can `POST` to `contextMenu.url` with `{ rowID, value }`. The consuming application owns this endpoint; NuGet does not register it automatically. Validate authorization, allowed values and current row state before saving. Return a successful response such as `204 No Content` to refresh the current table page, or an HTTP error when the operation cannot run.

The example application includes `Test/RowContextMenu` and requests in `Backend/ECSPrimengTableExample/RowContextMenu.http`. See the [configuration, conditions and screenshot guide](../../README.md#row-context-menu). The demo persists data and does not implement production authorization.
