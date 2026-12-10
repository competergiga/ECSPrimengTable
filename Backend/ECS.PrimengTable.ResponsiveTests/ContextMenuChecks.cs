using ECS.PrimengTable.Models;
using ECSPrimengTableExample.Controllers;
using ECSPrimengTableExample.DTOs;
using ECSPrimengTableExample.Interfaces;
using ECSPrimengTableExample.Services;
using Microsoft.AspNetCore.Mvc;
using Models.PrimengTableReusableComponent;

static class ContextMenuChecks {
    public static async Task RunAsync() {
        var repo = new ContextMenuRepository();
        var controller = new TestController(new TestService(repo));
        using var cancellation = new CancellationTokenSource();
        var token = cancellation.Token;
        var row = repo.Row!;
        async Task<IActionResult> Execute(int value, Guid? id = null) =>
            await controller.RowContextMenu(new RowContextMenuRequest { RowID = id ?? row.Id, Value = value }, token);
        void Check(bool condition, string message) {
            if (!condition) throw new Exception(message);
        }
        Check(await Execute(1) is NoContentResult && row.PayedTaxes && repo.Saves == 1, "Paid action was not saved.");
        Check(await Execute(1) is ObjectResult { StatusCode: 409 } && repo.Saves == 1, "Paid condition must be checked on the server.");
        Check(await Execute(2) is NoContentResult && !row.PayedTaxes, "Unpaid action failed.");
        Check(await Execute(2) is ObjectResult { StatusCode: 409 }, "Unpaid condition must be checked on the server.");
        Check(await Execute(3) is NoContentResult && row.CanBeDeleted, "Unconditional action failed.");
        Check(await Execute(3) is NoContentResult && !row.CanBeDeleted, "Unconditional action must work in both states.");
        Check(await Execute(99) is ObjectResult { StatusCode: 400 }, "Unknown action must be rejected.");
        Check(await Execute(1, Guid.Empty) is ObjectResult { StatusCode: 400 }, "Empty GUID must be rejected.");
        Check(await Execute(1, Guid.NewGuid()) is ObjectResult { StatusCode: 404 }, "Missing row must be rejected.");
        Check(repo.Saves == 4 && repo.LastToken == token && row.DateUpdated.Kind == DateTimeKind.Utc,
            "Rejected actions must not save; cancellation and update time must be forwarded.");
        Console.WriteLine("Row context menu: 10 assertions passed.");
    }

    private sealed class ContextMenuRepository : ITestRepository {
        public TestTable? Row { get; } = new() { Id = Guid.NewGuid(), Username = "Demo" };
        public int Saves { get; private set; }
        public CancellationToken LastToken { get; private set; }
        public Task<TestTable?> GetRowForUpdateAsync(Guid rowID, CancellationToken cancellationToken) {
            LastToken = cancellationToken;
            return Task.FromResult(Row?.Id == rowID ? Row : null);
        }
        public Task SaveChangesAsync(CancellationToken cancellationToken) {
            LastToken = cancellationToken;
            Saves++;
            return Task.CompletedTask;
        }
        public IQueryable<TestTable> GetTableData() => throw new NotSupportedException();
        public IQueryable<EmploymentStatusCategory> GetEmploymentStatusCategories() => throw new NotSupportedException();
        public Task<List<ViewDataModel>> GetViewsAsync(string username, ViewLoadRequestModel request) => throw new NotSupportedException();
        public Task SaveViewsAsync(string username, ViewSaveRequestModel request) => throw new NotSupportedException();
    }
}
