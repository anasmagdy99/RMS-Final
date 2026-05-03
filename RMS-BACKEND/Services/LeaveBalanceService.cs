using Microsoft.EntityFrameworkCore;
using RMS_BACKEND.Data;
using RMS_BACKEND.DTOs;
using RMS_BACKEND.Models;
using RMS_BACKEND.Repositories;

namespace RMS_BACKEND.Services
{
    public interface ILeaveBalanceService
    {
        Task<LeaveBalanceDto> GetLeaveBalanceAsync(int employeeId, DateTime? asOfDate = null);
        Task<List<LeaveBalanceDto>> GetLeaveBalancesForDepartmentAsync(int departmentId, DateTime? asOfDate = null);
        Task<List<LeaveBalanceDto>> GetLeaveBalancesForManagerAsync(int managerId, DateTime? asOfDate = null);
        Task<List<LeaveBalanceDto>> GetAllLeaveBalancesAsync(DateTime? asOfDate = null);
    }

    public class LeaveBalanceService : ILeaveBalanceService
    {
        private readonly ApplicationDbContext _context;
        private readonly ILeaveCalculationService _calculationService;

        public LeaveBalanceService(
            ApplicationDbContext context,
            ILeaveCalculationService calculationService)
        {
            _context = context;
            _calculationService = calculationService;
        }

        public async Task<LeaveBalanceDto> GetLeaveBalanceAsync(int employeeId, DateTime? asOfDate = null)
        {
            var calculationDate = asOfDate ?? DateTime.Now;

            var employee = await _context.Employees
                .Include(e => e.EmployeeLevel)
                .FirstOrDefaultAsync(e => e.Id == employeeId);

            if (employee == null)
                throw new Exception($"Employee with ID {employeeId} not found");

            // Calculate months of service
            var monthsOfService = CalculateMonthsOfService(employee.DateOfEmployment, calculationDate);
            var isInProbation = _calculationService.IsInProbationPeriod(employee.DateOfEmployment, calculationDate);

            // Get annual leave entitlement
            var annualLeaveEntitlement = employee.EmployeeLevel?.RegularLeaveperYear ?? 0;
            var monthlyAccrual = _calculationService.CalculateMonthlyAccrual(annualLeaveEntitlement);

            // Calculate total accrued leave
            var totalAccruedLeave = _calculationService.CalculateTotalAccruedLeave(
                employee.DateOfEmployment, 
                annualLeaveEntitlement, 
                calculationDate);

            // Get all transactions up to the calculation date
            var transactions = await _context.Transactions
                .Include(t => t.TransactionType)
                .Where(t => t.EmployeeId == employeeId && 
                           t.CreationDate <= calculationDate &&
                           (t.StatusID == TransactionStatus.ApprovedByHR)) // Only count approved leaves
                .ToListAsync();

            // Calculate total leave used
            double leaveUsed = 0;
            foreach (var transaction in transactions)
            {
                var days = _calculationService.CalculateLeaveDays(transaction, transaction.TransactionType!);
                leaveUsed += Math.Abs(days); // Use absolute value for display
            }

            // Calculate balance
            var leaveBalance = totalAccruedLeave - leaveUsed;

            // TODO: Implement carryover logic for previous year
            var carryover = 0.0; // Placeholder

            return new LeaveBalanceDto
            {
                EmployeeId = employee.Id,
                EmployeeCode = employee.Code,
                EmployeeName = employee.Name,
                DateOfEmployment = employee.DateOfEmployment,
                MonthsOfService = monthsOfService,
                EmployeeLevel = employee.EmployeeLevel?.LevelName ?? "",
                AnnualLeaveEntitlement = annualLeaveEntitlement,
                MonthlyAccrual = monthlyAccrual,
                TotalAccruedLeave = totalAccruedLeave,
                LeaveUsed = leaveUsed,
                LeaveBalance = leaveBalance,
                CarryoverFromPreviousYear = carryover,
                IsInProbation = isInProbation,
                CalculationDate = calculationDate
            };
        }

        public async Task<List<LeaveBalanceDto>> GetLeaveBalancesForDepartmentAsync(int departmentId, DateTime? asOfDate = null)
        {
            var employees = await _context.Employees
                .Where(e => e.DepartmentID == departmentId)
                .Select(e => e.Id)
                .ToListAsync();

            var balances = new List<LeaveBalanceDto>();
            foreach (var employeeId in employees)
            {
                var balance = await GetLeaveBalanceAsync(employeeId, asOfDate);
                balances.Add(balance);
            }

            return balances;
        }

        public async Task<List<LeaveBalanceDto>> GetLeaveBalancesForManagerAsync(int managerId, DateTime? asOfDate = null)
        {
            var employees = await _context.Employees
                .Where(e => e.ManagerId == managerId)
                .Select(e => e.Id)
                .ToListAsync();

            var balances = new List<LeaveBalanceDto>();
            foreach (var employeeId in employees)
            {
                var balance = await GetLeaveBalanceAsync(employeeId, asOfDate);
                balances.Add(balance);
            }

            return balances;
        }

        public async Task<List<LeaveBalanceDto>> GetAllLeaveBalancesAsync(DateTime? asOfDate = null)
        {
            var employees = await _context.Employees
                .Select(e => e.Id)
                .ToListAsync();

            var balances = new List<LeaveBalanceDto>();
            foreach (var employeeId in employees)
            {
                var balance = await GetLeaveBalanceAsync(employeeId, asOfDate);
                balances.Add(balance);
            }

            return balances;
        }

        private int CalculateMonthsOfService(DateTime dateOfEmployment, DateTime asOfDate)
        {
            var years = asOfDate.Year - dateOfEmployment.Year;
            var months = asOfDate.Month - dateOfEmployment.Month;
            var totalMonths = (years * 12) + months;

            if (asOfDate.Day < dateOfEmployment.Day)
                totalMonths--;

            return totalMonths > 0 ? totalMonths : 0;
        }
    }
}
