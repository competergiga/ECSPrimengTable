namespace ECSPrimengTableExample.DTOs;

/// <summary>Executes one of the main grid's demo actions for a row.</summary>
public sealed record RowContextMenuRequest {
    public Guid RowID { get; init; }
    public int Value { get; init; }
}

public enum RowContextMenuResult {
    Success,
    InvalidAction,
    NotFound,
    Conflict
}
