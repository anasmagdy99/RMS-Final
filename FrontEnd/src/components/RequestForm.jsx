import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import employeeService from '../services/employeeService';
import CustomSelect from './CustomSelect';
import CustomDatePicker from './CustomDatePicker';

const RequestForm = ({ mode, request, onSubmit, onCancel }) => {
    const { user } = useAuth();
    const { showAlert } = useNotification();
    const [formData, setFormData] = useState({
        transactionTypesID: request?.transactionTypesID || 2, // Default to Annual Leave
        startDate: request?.startDate?.split('T')[0] || '',
        endDate: request?.endDate?.split('T')[0] || '',
        substituteEmployeeId: request?.substituteEmployeeId || '',
        leaveRationale: request?.leaveRationale || '',
    });

    const [employees, setEmployees] = useState([]);
    const [loadingEmployees, setLoadingEmployees] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        fetchEmployees();
    }, []);

    const fetchEmployees = async () => {
        try {
            setLoadingEmployees(true);
            const data = await employeeService.getAll();
            // Filter to show employees in the same department, excluding current user
            const sameDepartment = (data || []).filter(
                emp => emp.departmentID === user?.departmentID
                    && emp.id !== user?.id
            );
            setEmployees(sameDepartment);
        } catch (error) {
            console.error('Error fetching employees:', error);
        } finally {
            setLoadingEmployees(false);
        }
    };

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: name === 'transactionTypesID' || name === 'substituteEmployeeId'
                ? (value ? parseInt(value) : '')
                : value
        }));
    };

    const handleCustomChange = (name, value) => {
        setFormData(prev => ({
            ...prev,
            [name]: name === 'transactionTypesID' || name === 'substituteEmployeeId'
                ? (value ? parseInt(value) : '')
                : value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        // Validation
        if (!formData.startDate || !formData.endDate) {
            showAlert('Please select both start and end dates', 'warning');
            return;
        }

        if (new Date(formData.endDate) < new Date(formData.startDate)) {
            showAlert('End date must be after start date', 'warning');
            return;
        }

        setSubmitting(true);
        try {
            // Ensure substituteEmployeeId is a number (0 if not selected)
            const submitData = {
                ...formData,
                substituteEmployeeId: formData.substituteEmployeeId || null,
            };
            await onSubmit(submitData);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="request-form">
            <div className="form-group">
                <label className="label">Leave Type *</label>
                <CustomSelect
                    value={formData.transactionTypesID}
                    onChange={(val) => handleCustomChange('transactionTypesID', val)}
                    options={[
                        { value: 2, label: 'Annual Leave' },
                        { value: 1, label: 'Casual Leave' },
                        { value: 3, label: 'Sick Leave' }
                    ]}
                />
            </div>

            <div className="form-row">
                <div className="form-group">
                    <CustomDatePicker
                        label="Start Date *"
                        value={formData.startDate}
                        onChange={(val) => handleCustomChange('startDate', val)}
                    />
                </div>

                <div className="form-group">
                    <CustomDatePicker
                        label="End Date *"
                        value={formData.endDate}
                        onChange={(val) => handleCustomChange('endDate', val)}
                    />
                </div>
            </div>

            <div className="form-group">
                <label className="label">Substitute Employee (Optional)</label>
                <CustomSelect
                    value={formData.substituteEmployeeId}
                    onChange={(val) => handleCustomChange('substituteEmployeeId', val)}
                    placeholder={loadingEmployees ? "Loading..." : "-- Select Substitute --"}
                    options={[
                        { value: '', label: '-- None --' },
                        ...employees.map(emp => ({
                            value: emp.id,
                            label: `${emp.name} (${emp.code})`
                        }))
                    ]}
                />
                <small style={{ color: '#6B7280', fontSize: '0.75rem', marginTop: '4px', display: 'block' }}>
                    {loadingEmployees ? 'Loading employees...' : 'Select a colleague (non-manager) to cover your duties'}
                </small>
            </div>

            <div className="form-group">
                <label htmlFor="leaveRationale" className="label">Reason for Leave *</label>
                <textarea
                    id="leaveRationale"
                    name="leaveRationale"
                    value={formData.leaveRationale}
                    onChange={handleChange}
                    className="input"
                    rows={4}
                    placeholder="Please provide a reason for your leave request..."
                    required
                />
            </div>

            <div className="form-actions">
                <button
                    type="button"
                    onClick={onCancel}
                    className="btn btn-secondary"
                    disabled={submitting}
                >
                    Cancel
                </button>
                <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                >
                    {submitting ? 'Submitting...' : (mode === 'create' ? 'Create Request' : 'Update Request')}
                </button>
            </div>
        </form>
    );
};

export default RequestForm;
