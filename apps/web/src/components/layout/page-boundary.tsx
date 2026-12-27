import { Component, Suspense, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

// A page's code is downloaded when it is first opened: show that it is coming, and offer a retry if it never does.
class ErrorFallback extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center text-sm text-muted-foreground">
        <p>Không mở được trang này, kiểm tra mạng rồi tải lại</p>
        <Button variant="outline" onClick={() => window.location.reload()}>
          Tải lại
        </Button>
      </div>
    );
  }
}

export function PageBoundary({ children }: { children: ReactNode }) {
  return (
    <ErrorFallback>
      <Suspense
        fallback={
          <div className="flex justify-center py-16">
            <Loader2 aria-label="Đang mở trang" className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        }
      >
        {children}
      </Suspense>
    </ErrorFallback>
  );
}
