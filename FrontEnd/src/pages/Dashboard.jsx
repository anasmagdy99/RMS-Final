import React, { useState, useEffect, useMemo } from 'react';
import { BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Palmtree, Umbrella, HeartPulse, Hash, AlertCircle, Users, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import requestService from '../services/requestService';
import Card from '../components/Card';
import Loading from '../components/Loading';
import CustomSelect from '../components/CustomSelect';
import CustomDatePicker from '../components/CustomDatePicker';
import './Dashboard.css';

const STATUS_OPTIONS = [
    { value: '', label: 'All Statuses' },
    { value: '1', label: 'Pending' },
    { value: '2', label: 'Pending HR' },
    { value: '3', label: 'Approved' },
    { value: '4', label: 'Rejected by Manager' },
    { value: '5', label: 'Rejected by HR' },
    { value: '6', label: 'Cancelled' },
];

const Dashboard = () => {
    const { user, isManager, isHR, isBoard } = useAuth();

    // Tab state: 'my' or 'team'
    const [activeTab, setActiveTab] = useState('my');

    // Data
    const [myRequests, setMyRequests] = useState([]);
    const [teamRequests, setTeamRequests] = useState([]);
    const [loadingMy, setLoadingMy] = useState(true);
    const [loadingTeam, setLoadingTeam] = useState(false);
    const [error, setError] = useState(null);

    // Filters
    const [filters, setFilters] = useState({
        fromDate: '',
        toDate: '',
        statusID: '3', // Default: Approved
    });

    // Fetch my requests on mount
    useEffect(() => {
        fetchMyRequests();
    }, []);

    // Fetch team requests when tab changes to 'team'
    useEffect(() => {
        if (activeTab === 'team' && (isManager || isHR) && teamRequests.length === 0) {
            fetchTeamRequests();
        }
    }, [activeTab, isManager, isHR]);

    const fetchMyRequests = async () => {
        try {
            setLoadingMy(true);
            setError(null);
            // Board sees all company requests, others see their own
            const data = isBoard
                ? await requestService.getAllRequests()
                : await requestService.getMyRequests();
            setMyRequests(data);
        } catch (err) {
            console.error('Error fetching requests:', err);
            setError(err.response?.data?.message || err.message || 'Failed to load requests');
        } finally {
            setLoadingMy(false);
        }
    };

    const fetchTeamRequests = async () => {
        try {
            setLoadingTeam(true);
            // HR sees all employee requests, Manager sees only their team
            const data = isHR
                ? await requestService.getAllRequests()
                : await requestService.getTeamRequests();
            setTeamRequests(data);
        } catch (err) {
            console.error('Error fetching team requests:', err);
            setError(err.response?.data?.message || err.message || 'Failed to load team requests');
        } finally {
            setLoadingTeam(false);
        }
    };

    // Get current dataset based on active tab
    const currentRequests = activeTab === 'my' ? myRequests : teamRequests;

    // Apply filters
    const filteredRequests = useMemo(() => {
        let result = [...currentRequests];

        // Filter by status
        if (filters.statusID) {
            result = result.filter(r => r.statusID === parseInt(filters.statusID));
        }

        // Filter by from date
        if (filters.fromDate) {
            result = result.filter(r => {
                const startDate = new Date(r.startDate);
                const fromDate = new Date(filters.fromDate);
                return startDate >= fromDate;
            });
        }

        // Filter by to date
        if (filters.toDate) {
            result = result.filter(r => {
                const endDate = new Date(r.endDate);
                const toDate = new Date(filters.toDate);
                return endDate <= toDate;
            });
        }

        return result;
    }, [currentRequests, filters]);

    // Calculate stats from filtered requests
    const stats = useMemo(() => {
        const annualDays = filteredRequests
            .filter(r => r.transactionTypeName?.toLowerCase().includes('annual'))
            .reduce((sum, r) => sum + Math.abs(r.calculatedDays || 0), 0);

        const casualDays = filteredRequests
            .filter(r => r.transactionTypeName?.toLowerCase().includes('casual'))
            .reduce((sum, r) => sum + Math.abs(r.calculatedDays || 0), 0);

        const sickDays = filteredRequests
            .filter(r => r.transactionTypeName?.toLowerCase().includes('sick'))
            .reduce((sum, r) => sum + Math.abs(r.calculatedDays || 0), 0);

        return {
            annual: annualDays,
            casual: casualDays,
            sick: sickDays,
            total: filteredRequests.length,
        };
    }, [filteredRequests]);

    // Professional Business Palette - Neutral but vibrant
    const CHART_COLORS = ['#C4161C', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#14B8A6'];

    const CustomTooltip = ({ active, payload, label }) => {
        if (active && payload && payload.length) {
            return (
                <div className="custom-chart-tooltip" style={{
                    backgroundColor: '#fff',
                    padding: '12px',
                    border: '1px solid #e2e8f0',
                    borderRadius: '8px',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
                }}>
                    <p style={{ margin: 0, fontWeight: 700, color: '#1e293b', fontSize: '14px' }}>{label}</p>
                    <p style={{ margin: 0, color: payload[0].fill, fontSize: '13px', fontWeight: 600 }}>
                        {payload[0].value} {payload[0].value === 1 ? 'Request' : 'Requests'}
                    </p>
                </div>
            );
        }
        return null;
    };

    // Chart data
    const chartData = useMemo(() => {
        // Bar chart: by type — colors assigned by position (1st=Red, 2nd=Blue, 3rd=Green)
        const barData = [
            { label: 'Annual', value: stats.annual },
            { label: 'Casual', value: stats.casual },
            { label: 'Sick', value: stats.sick },
        ]
            .filter(d => d.value > 0)
            .map((d, index) => ({ ...d, fill: CHART_COLORS[index % CHART_COLORS.length] }));

        // Pie chart: by status
        const statusGroups = {};
        filteredRequests.forEach(r => {
            const name = r.statusName || 'Unknown';
            statusGroups[name] = (statusGroups[name] || 0) + 1;
        });

        const pieData = Object.entries(statusGroups).map(([label, value]) => ({
            label,
            value,
            percentage: filteredRequests.length > 0 ? (value / filteredRequests.length) * 100 : 0,
        }));

        return { barData, pieData };
    }, [filteredRequests, stats]);

    const handleFilterChange = (key, value) => {
        setFilters(prev => ({ ...prev, [key]: value }));
    };

    const handleClearFilters = () => {
        setFilters({
            fromDate: '',
            toDate: '',
            statusID: '3', // Reset to default Approved
        });
    };

    const isLoading = activeTab === 'my' ? loadingMy : loadingTeam;

    if (isLoading) {
        return <Loading message={activeTab === 'my' ? 'Loading your dashboard...' : 'Loading team dashboard...'} />;
    }

    if (error) {
        return (
            <div className="dashboard-page">
                <div className="alert alert-error">
                    <AlertCircle className="alert-icon" size={20} />
                    <div>
                        <strong>Error loading dashboard:</strong>
                        <p>{error}</p>
                        <button className="btn btn-primary" onClick={activeTab === 'my' ? fetchMyRequests : fetchTeamRequests}>
                            Retry
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // Determine if Team tab should be visible (Employee, Manager, HR — NOT Board)
    const showTeamTab = !isBoard;

    return (
        <div className="dashboard-page">
            {/* Welcome Banner */}
            <div className="dashboard-banner">
                <div className="dashboard-banner-content">
                    <h1>{isBoard ? 'Company Dashboard' : 'Dashboard'}</h1>
                    <p>
                        {isBoard
                            ? 'Company-wide leave overview'
                            : `Welcome back, ${user?.name}`
                        }
                    </p>
                </div>
            </div>

            {/* Tabs */}
            {showTeamTab && (
                <div className="dashboard-tabs">
                    <button
                        className={`dashboard-tab ${activeTab === 'my' ? 'active' : ''}`}
                        onClick={() => setActiveTab('my')}
                    >
                        <User size={18} />
                        <span>Dashboard</span>
                    </button>
                    <button
                        className={`dashboard-tab ${activeTab === 'team' ? 'active' : ''}`}
                        onClick={() => setActiveTab('team')}
                    >
                        <Users size={18} />
                        <span>{isHR ? 'Employees Dashboard' : 'My Team Dashboard'}</span>
                    </button>
                </div>
            )}

            {/* Team Tab: Not a Manager Message (only for non-HR, non-Manager employees) */}
            {activeTab === 'team' && !isManager && !isHR && (
                <Card className="not-manager-card">
                    <div className="not-manager-content">
                        <Users size={48} className="not-manager-icon" />
                        <h2>No Team Assigned</h2>
                        <p>You are not currently a manager. When employees are assigned to you as their manager, their requests will appear here.</p>
                    </div>
                </Card>
            )}

            {/* Dashboard Content (show for "my" tab always, or "team" tab if manager or HR) */}
            {(activeTab === 'my' || (activeTab === 'team' && (isManager || isHR))) && (
                <>
                    {/* Filters */}
                    <Card className="filters-card mb-3">
                        <div className="filters-header-row">
                            <h3 className="filters-title">Filters</h3>
                            <button
                                className="btn btn-secondary btn-sm"
                                onClick={handleClearFilters}
                            >
                                Clear All
                            </button>
                        </div>

                        <div className="dashboard-filter-grid">
                            <CustomDatePicker
                                label="From Date"
                                value={filters.fromDate}
                                onChange={(val) => handleFilterChange('fromDate', val)}
                            />

                            <CustomDatePicker
                                label="To Date"
                                value={filters.toDate}
                                onChange={(val) => handleFilterChange('toDate', val)}
                            />

                            <CustomSelect
                                label="Status"
                                value={filters.statusID}
                                onChange={(val) => handleFilterChange('statusID', val)}
                                options={STATUS_OPTIONS}
                            />
                        </div>
                    </Card>

                    {/* Statistics Cards */}
                    <div className="stats-grid">
                        <Card hoverable={false} className="stat-card stat-annual">
                            <div className="stat-content">
                                <div className="stat-label">Annual Leave</div>
                                <div className="stat-value">{stats.annual} <span className="stat-unit">days</span></div>
                            </div>
                            <div className="stat-icon-container">
                                <Palmtree size={24} />
                            </div>
                        </Card>

                        <Card hoverable={false} className="stat-card stat-casual">
                            <div className="stat-content">
                                <div className="stat-label">Casual Leave</div>
                                <div className="stat-value">{stats.casual} <span className="stat-unit">days</span></div>
                            </div>
                            <div className="stat-icon-container">
                                <Umbrella size={24} />
                            </div>
                        </Card>

                        <Card hoverable={false} className="stat-card stat-sick">
                            <div className="stat-content">
                                <div className="stat-label">Sick Leave</div>
                                <div className="stat-value">{stats.sick} <span className="stat-unit">days</span></div>
                            </div>
                            <div className="stat-icon-container">
                                <HeartPulse size={24} />
                            </div>
                        </Card>

                        <Card hoverable={false} className="stat-card stat-total">
                            <div className="stat-content">
                                <div className="stat-label">Request Count</div>
                                <div className="stat-value">{stats.total}</div>
                            </div>
                            <div className="stat-icon-container">
                                <Hash size={24} />
                            </div>
                        </Card>
                    </div>

                    {/* Charts */}
                    <div className="charts-grid">
                        <Card title="Requests by Type" className="chart-card">
                            {chartData.barData.length > 0 ? (
                                <ResponsiveContainer width="100%" height={350}>
                                    <BarChart data={chartData.barData}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                        <XAxis
                                            dataKey="label"
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#64748b', fontSize: 12 }}
                                            dy={10}
                                        />
                                        <YAxis
                                            axisLine={false}
                                            tickLine={false}
                                            tick={{ fill: '#64748b', fontSize: 12 }}
                                            allowDecimals={false}
                                        />
                                        <Tooltip content={<CustomTooltip />} cursor={{ fill: '#f8fafc' }} />
                                        <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40}>
                                            {chartData.barData.map((entry, index) => (
                                                <Cell key={`bar-${index}`} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="no-data-message">
                                    <p>No data available for the selected filters</p>
                                </div>
                            )}
                        </Card>

                        <Card title="Status Distribution" className="chart-card">
                            {chartData.pieData.length > 0 ? (
                                <ResponsiveContainer width="100%" height={350}>
                                    <PieChart>
                                        <Pie
                                            data={chartData.pieData}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={60}
                                            outerRadius={100}
                                            paddingAngle={5}
                                            dataKey="value"
                                        >
                                            {chartData.pieData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} stroke="none" />
                                            ))}
                                        </Pie>
                                        <Tooltip content={<CustomTooltip />} />
                                        <Legend
                                            verticalAlign="bottom"
                                            height={36}
                                            iconType="circle"
                                            formatter={(value) => <span style={{ color: '#475569', fontSize: '12px' }}>{value}</span>}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : (
                                <div className="no-data-message">
                                    <p>No data available for the selected filters</p>
                                </div>
                            )}
                        </Card>
                    </div>
                </>
            )}
        </div>
    );
};

export default Dashboard;
