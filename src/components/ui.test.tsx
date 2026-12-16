import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Badge, Button, EmptyState, Modal } from "./ui";
import { Logo } from "./Logo";

describe("temel arayüz bileşenleri", () => {
  it("Logo metinle birlikte görünür", () => {
    render(<Logo withText subtitle="Yılmaz Tesisat" />);
    expect(screen.getByRole("img", { name: "UstaCep logosu" })).toBeInTheDocument();
    expect(screen.getByText("Yılmaz Tesisat")).toBeInTheDocument();
  });

  it("Button tıklamayı iletir", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Kaydet</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Kaydet" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("Badge tone sınıfını uygular", () => {
    render(<Badge tone="green">Ödendi</Badge>);
    expect(screen.getByText("Ödendi")).toHaveClass("chip-green");
  });

  it("EmptyState başlık ve metni gösterir", () => {
    render(<EmptyState title="Kayıt yok" text="İlk kaydı ekleyin." />);
    expect(screen.getByText("Kayıt yok")).toBeInTheDocument();
    expect(screen.getByText("İlk kaydı ekleyin.")).toBeInTheDocument();
  });

  it("Modal açılır, Escape ile kapanır", async () => {
    function Harness() {
      const [open, setOpen] = useState(true);
      return (
        <Modal open={open} onClose={() => setOpen(false)} title="Yeni Müşteri">
          <p>Form içeriği</p>
        </Modal>
      );
    }
    render(<Harness />);
    expect(screen.getByRole("dialog", { name: "Yeni Müşteri" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
