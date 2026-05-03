import React, { useState, useEffect } from 'react';
import { BarChart3, TrendingUp, TrendingDown, Calendar } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import leaveBalanceService from '../services/leaveBalanceService';
import Card from '../components/Card';
import Loading from '../components/Loading';
import CustomDatePicker from '../components/CustomDatePicker';
import './LeaveBalance.css';

const LeaveBalance = () => {
    const { user, isHR, isBoard, isManager } = useAuth();
    const [balance, setBalance] = useState(null);
    const [teamBalances, setTeamBalances] = useState([]);
    const [loading, setLoading] = useState(true);
    const [asOfDate, setAsOfDate] = useState('');

    useEffect(() => {
        fetchBalanceData();
    }, [asOfDate]);

    const fetchBalanceData = async () => {
        try {
            setLoading(true);

            // Fetch my balance
            const myBalance = await leaveBalanceService.getMyBalance(asOfDate || null);
            setBalance(myBalance);

            // Fetch team balances if manager, HR, or Board
            if (isManager || isHR || isBoard) {
                let teamData = [];
                if (isHR || isBoard) {
                    teamData = await leaveBalanceService.getAllBalances(asOfDate || null);
                } else if (isManager) {
                    teamData = await leaveBalanceService.getTeamBalances(asOfDate || null);
                }
                setTeamBalances(teamData);
            }
        } catch (error) {
            console.error('Error fetching balance data:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <Loading message="Loading leave balance..." />;
    }

    return (
        <div className="leave-balance-page">
            <div className="page-header">
                <div>
                    <h1>Leave Balance</h1>
                    <p className="page-subtitle">View your leave balance and accruals</p>
                </div>
                <div className="form-group" style={{ marginBottom: 0, minWidth: '200px' }}>
                    <CustomDatePicker
                        label="As of Date"
                        value={asOfDate}
                        onChange={(val) => setAsOfDate(val)}
                    />
                </div>
            </div>

            {/* My Balance */}
            {balance && (
                <div className="balance-section">
                    <h2 className="section-title">My Leave Balance</h2>

                    <div className="balance-cards-grid">
                        <Card hoverable={false} className="stat-card">
                            <div className="stat-content">
                                <div className="stat-label">Available Balance</div>
                                <div className="stat-value">{balance.leaveBalance?.toFixed(1) || 0}</div>
                            </div>
                            <div className="stat-icon-container">
                                <BarChart3 size={24} />
                            </div>
                        </Card>

                        <Card hoverable={false} className="stat-card">
                            <div className="stat-content">
                                <div className="stat-label">Total Accrued</div>
                                <div className="stat-value">{balance.totalAccruedLeave?.toFixed(1) || 0}</div>
                            </div>
                            <div className="stat-icon-container">
                                <TrendingUp size={24} />
                            </div>
                        </Card>

                        <Card hoverable={false} className="stat-card">
                            <div className="stat-content">
                                <div className="stat-label">Leave Used</div>
                                <div className="stat-value">{balance.leaveUsed?.toFixed(1) || 0}</div>
                            </div>
                            <div className="stat-icon-container">
                                <TrendingDown size={24} />
                            </div>
                        </Card>

                        <Card hoverable={false} className="stat-card">
                            <div className="stat-content">
                                <div className="stat-label">Annual Entitlement</div>
                                <div className="stat-value">{balance.annualLeaveEntitlement || 0}</div>
                            </div>
                            <div className="stat-icon-container">
                                <Calendar size={24} />
                            </div>
                        </Card>
                    </div>

                    <Card title="Detailed Information" className="mt-3">
                        <div className="details-grid">
                            <div className="detail-item">
                                <span className="detail-label">Employee Code:</span>
                                <span className="detail-value">{balance.employeeCode}</span>
                            </div>
                            <div className="detail-item">
                                <span className="detail-label">Employee Name:</span>
                                <span className="detail-value">{balance.employeeName}</span>
                            </div>
                            <div className="detail-item">
                                <span className="detail-label">Date of Employment:</span>
                                <span className="detail-value">
                                    {new Date(balance.dateOfEmployment).toLocaleDateString()}
                                </span>
                            </div>
                            <div className="detail-item">
                                <span className="detail-label">Months of Service:</span>
                                <span className="detail-value">{balance.monthsOfService}</span>
                            </div>
                            <div className="detail-item">
                                <span className="detail-label">Employee Level:</span>
                                <span className="detail-value">{balance.employeeLevel}</span>
                            </div>
                            <div className="detail-item">
                                <span className="detail-label">Monthly Accrual:</span>
                                <span className="detail-value">{balance.monthlyAccrual?.toFixed(2)}</span>
                            </div>
                            <div className="detail-item">
                                <span className="detail-label">Carryover:</span>
                                <span className="detail-value">{balance.carryoverFromPreviousYear?.toFixed(1) || 0}</span>
                            </div>
                            <div className="detail-item">
                                <span className="detail-label">In Probation:</span>
                                <span className="detail-value">{balance.isInProbation ? 'Yes' : 'No'}</span>
                            </div>
                        </div>
                    </Card>
                </div>
            )}

            {/* Team Balances */}
            {(isManager || isHR || isBoard) && teamBalances.length > 0 && (
                <div className="balance-section">
                    <h2 className="section-title">
                        {isHR || isBoard ? 'All Employees' : 'Team Members'} Leave Balances
                    </h2>

                    <Card className="card-no-padding">
                        <div className="team-balances-table">
                            <table className="balance-table">
                                <thead>
                                    <tr>
                                        <th>Code</th>
                                        <th>Name</th>
                                        <th>Level</th>
                                        <th>Total Accrued</th>
                                        <th>Used</th>
                                        <th>Balance</th>
                                        <th>Entitlement</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {teamBalances.map((emp) => (
                                        <tr key={emp.employeeId}>
                                            <td>{emp.employeeCode}</td>
                                            <td>{emp.employeeName}</td>
                                            <td>
                                                <span className="badge badge-level">{emp.employeeLevel}</span>
                                            </td>
                                            <td>{emp.totalAccruedLeave?.toFixed(1)}</td>
                                            <td>{emp.leaveUsed?.toFixed(1)}</td>
                                            <td>
                                                <strong className="text-primary">{emp.leaveBalance?.toFixed(1)}</strong>
                                            </td>
                                            <td>{emp.annualLeaveEntitlement}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default LeaveBalance;
