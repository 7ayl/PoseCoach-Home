export const api = {
  async request(path, options = {}) {
    const token = localStorage.getItem('posecoach_token')
    const response = await fetch(`/api${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(data.message || '请求失败')
    return data
  }
}
