import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Glasses } from "lucide-react";
import { loginSchema, type LoginInput } from "@smartpos/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { InstallHint } from "@/components/layout/install-hint";
import { useLogin } from "@/features/auth/hooks";
import { useAuthStore } from "@/stores/auth-store";
import { DemoButtons } from "@/demo/idea-panel";
import { ProductArt } from "@/demo/product-art";
import { useIdea } from "@/demo/ideas";
import { cn } from "@/lib/utils";

export function LoginPage() {
  const login = useLogin();
  const sessionNotice = useAuthStore((s) => s.sessionNotice);
  const [showPassword, setShowPassword] = useState(false);
  const drawn = useIdea("tranh");
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) });

  return (
    <div className="app-login pt-safe pb-safe flex min-h-dvh flex-col items-center justify-center bg-secondary px-4">
      <div className="w-full max-w-sm py-4">
        <Card className="app-login-card">
          <CardHeader className="items-center text-center">
            {drawn ? (
              // gọng kính "lấy nét" khi mở trang: chi tiết nhận diện của bản mẫu
              <ProductArt name="Gọng kính" className={cn("focus-in mb-2 h-20 w-32 rounded-xl p-2")} />
            ) : (
              <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Glasses className="h-6 w-6" />
              </div>
            )}
            <CardTitle className="text-xl">SmartPOS</CardTitle>
            <CardDescription>Đăng nhập để bán hàng và quản lý cửa hàng</CardDescription>
          </CardHeader>
          <CardContent>
            {sessionNotice && (
              <p className="mb-4 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                {sessionNotice}
              </p>
            )}
            {/* the autocomplete names are what lets Safari save the login and fill it back with Face ID */}
            <form className="space-y-4" onSubmit={handleSubmit((data) => login.mutate(data))}>
              <div className="space-y-1.5">
                <Label htmlFor="username">Tên đăng nhập</Label>
                <Input
                  id="username"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  {...register("username")}
                />
                {errors.username && <p className="text-xs text-destructive">{errors.username.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Mật khẩu</Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    className="pr-12"
                    {...register("password")}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="text-xs text-destructive">{errors.password.message}</p>}
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={login.isPending}>
                {login.isPending ? "Đang đăng nhập..." : "Đăng nhập"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <div className="mt-3">
          <InstallHint />
        </div>
        <div className="mt-2 flex justify-center">
          <DemoButtons search={false} className="bg-card shadow-sm" />
        </div>
      </div>
    </div>
  );
}
