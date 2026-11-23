import { useMutation } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "@/stores/auth-store";
import { toast } from "@/stores/toast-store";
import { loginRequest, logoutRequest } from "./api";

export function useLogin() {
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const navigate = useNavigate();

  return useMutation({
    mutationFn: loginRequest,
    onSuccess: (data) => {
      setAccessToken(data.accessToken, data.user);
      navigate("/pos", { replace: true });
    },
    onError: (error: unknown) => {
      // Server-side failures (e.g. 503 database unavailable) aren't a wrong
      // password, so show what the server said instead of blaming the credentials.
      const response = (error as { response?: { status?: number; data?: { message?: string } } }).response;
      const serverFault = response?.status !== undefined && response.status >= 500;
      toast({
        title: "Đăng nhập thất bại",
        description: serverFault
          ? (response.data?.message ?? "Máy chủ đang gặp sự cố. Vui lòng thử lại sau.")
          : "Tên đăng nhập hoặc mật khẩu không đúng",
        variant: "destructive",
      });
    },
  });
}

export function useLogout() {
  const logout = useAuthStore((s) => s.logout);
  const navigate = useNavigate();

  return useMutation({
    mutationFn: logoutRequest,
    onSettled: () => {
      logout();
      navigate("/login", { replace: true });
    },
  });
}
