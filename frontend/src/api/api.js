import axios from "axios";

const API_URL = "http://127.0.0.1:8000"; // change to your backend URL

export const registerUser = async (email, password, full_name, role = "student") => {
  return axios.post(`${API_URL}/auth/register`, { email, password, full_name, role });
};

export const loginUser = async (email, password) => {
  return axios.post(`${API_URL}/auth/login`, { email, password });
};

//export const createCurriculum = async (subject, module, description) => {
//  return axios.post(`${API_URL}/curriculum/`, { subject, module, description });
//};

//export const listCurriculum = async () => {
//  return axios.get(`${API_URL}/curriculum/`);
//};
