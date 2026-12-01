
import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

import { api, setTokens, clearTokens } from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      const refreshToken = localStorage.getItem("refresh_token");

      if (!refreshToken) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.post("/auth/refresh", {
          refresh_token: refreshToken,
        });

        setTokens(
          response.data.access_token,
          response.data.refresh_token
        );

        const userResponse = await api.get("/auth/me");
        setUser(userResponse.data);
      } catch {
        clearTokens();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  const login = async (email, password) => {
    const response = await api.post("/auth/login", {
      email,
      password,
    });

    setTokens(
      response.data.access_token,
      response.data.refresh_token
    );

    setUser(response.data.user);
    return response.data;
  };

  const register = async (name, email, password) => {
    return api.post("/auth/register", {
      name,
      email,
      password,
    });
  };

  const logout = async () => {
    const refreshToken = localStorage.getItem("refresh_token");

    try {
      if (refreshToken) {
        await api.post("/auth/logout", {
          refresh_token: refreshToken,
        });
      }
    } finally {
      clearTokens();
      setUser(null);
      window.location.href = "/login";
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
