import { apiClient } from '../config/api'

class ServiceLogService {
  async list() {
    return apiClient.get('/api/services', { timeout: 20000 })
  }

  async create(payload) {
    return apiClient.post('/api/services', payload, { timeout: 20000 })
  }

  async update(id, payload) {
    return apiClient.patch(`/api/services/${id}`, payload, { timeout: 20000 })
  }

  async remove(id) {
    return apiClient.delete(`/api/services/${id}`, { timeout: 20000 })
  }
}

export default new ServiceLogService()
