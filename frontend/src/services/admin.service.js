import api from '../api/axios';

export const adminService = {
  getDashboardStats() {
    return api.get('/admin/dashboard/stats');
  },

  getPendingDoctors() {
    return api.get('/admin/doctors/pending');
  },

  getDoctors(params = {}) {
    return api.get('/admin/doctors', { params });
  },

  getDoctorDetails(doctorId) {
    return api.get(`/admin/doctors/${doctorId}`);
  },

  approveDoctor(doctorId) {
    return api.patch(`/admin/doctors/${doctorId}/approve`);
  },

  rejectDoctor(doctorId, rejectionReason) {
    return api.patch(`/admin/doctors/${doctorId}/reject`, { rejectionReason });
  },

  updateDoctorVerificationStatus(doctorId, payload) {
    return api.patch(`/admin/doctors/${doctorId}/verification-status`, payload);
  },

  getVerificationHistory(doctorId) {
    return api.get(`/admin/doctors/${doctorId}/verification-history`);
  },

  getUsers(params = {}) {
    return api.get('/admin/users', { params });
  },

  updateUserAccountStatus(userId, accountStatus) {
    return api.patch(`/admin/users/${userId}/status`, { accountStatus });
  },
};
