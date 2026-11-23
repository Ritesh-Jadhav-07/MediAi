import api from '../api/axios';

export const appointmentService = {
  book(payload) {
    return api.post('/appointments', payload);
  },

  getPatientAppointments(params = {}) {
    return api.get('/appointments/patient/my-appointments', { params });
  },

  cancel(appointmentId, cancellationReason) {
    return api.patch(`/appointments/patient/my-appointments/${appointmentId}/cancel`, {
      cancellationReason,
    });
  },

  requestPatientReschedule(appointmentId, payload) {
    return api.patch(`/appointments/patient/my-appointments/${appointmentId}/reschedule`, payload);
  },

  respondToDoctorReschedule(appointmentId, payload) {
    return api.patch(
      `/appointments/patient/my-appointments/${appointmentId}/reschedule/respond`,
      payload
    );
  },

  getPatientRescheduleRequests(params = {}) {
    return api.get('/appointments/patient/reschedule-requests', { params });
  },

  getDoctorRequests(params = {}) {
    return api.get('/appointments/doctor/requests', { params });
  },

  respondToRequest(appointmentId, payload) {
    return api.patch(`/appointments/doctor/requests/${appointmentId}/respond`, payload);
  },

  updateOutcome(appointmentId, payload) {
    return api.patch(`/appointments/doctor/requests/${appointmentId}/outcome`, payload);
  },

  getDoctorAppointments(params = {}) {
    return api.get('/appointments/doctor/my-appointments', { params });
  },

  getDoctorRescheduleRequests(params = {}) {
    return api.get('/appointments/doctor/reschedule-requests', { params });
  },

  respondToPatientReschedule(appointmentId, payload) {
    return api.patch(`/appointments/doctor/requests/${appointmentId}/reschedule/respond`, payload);
  },

  requestDoctorReschedule(appointmentId, payload) {
    return api.patch(`/appointments/doctor/my-appointments/${appointmentId}/reschedule`, payload);
  },
};
