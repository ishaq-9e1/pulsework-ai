import axios from "axios";
export const mockApi = axios.create({
  baseURL: "https://jsonplaceholder.typicode.com",
  timeout: 10000,
});
export async function fetchMockEmployees(signal) {
  const response = await mockApi.get("/users", { signal });
  return response.data;
}
