import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { saveCustomer } from "../db/repo";
import type { Customer } from "../types";
import { formatPhone, isValidPhone, normalizePhone } from "../utils/format";
import {
  Button,
  Field,
  Input,
  Modal,
  Textarea,
  useToast,
} from "./ui";

export function CustomerFormModal({
  open,
  onClose,
  customer,
}: {
  open: boolean;
  onClose: () => void;
  customer?: Customer | null;
}) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [phone2, setPhone2] = useState("");
  const [address, setAddress] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<{ name?: string; phone?: string; phone2?: string }>({});

  useEffect(() => {
    if (!open) return;
    setName(customer?.name ?? "");
    setPhone(customer ? formatPhone(customer.phone) : "");
    setPhone2(customer?.phone2 ? formatPhone(customer.phone2) : "");
    setAddress(customer?.address ?? "");
    setDistrict(customer?.district ?? "");
    setCity(customer?.city ?? "");
    setNote(customer?.note ?? "");
    setErrors({});
  }, [open, customer]);

  async function submit() {
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = "Ad soyad zorunlu.";
    if (!isValidPhone(phone)) nextErrors.phone = "Geçerli bir telefon girin (örn. 0555 123 45 67).";
    if (phone2.trim() && !isValidPhone(phone2)) nextErrors.phone2 = "İkinci telefon geçersiz.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    try {
      await saveCustomer({
        id: customer?.id,
        name: name.trim(),
        phone: normalizePhone(phone),
        phone2: phone2.trim() ? normalizePhone(phone2) : undefined,
        address: address.trim() || undefined,
        district: district.trim() || undefined,
        city: city.trim() || undefined,
        note: note.trim() || undefined,
      });
      toast(customer ? "Müşteri güncellendi." : "Müşteri eklendi.");
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Kayıt başarısız.", "error");
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={customer ? "Müşteriyi Düzenle" : "Yeni Müşteri"}
      description={customer ? "Müşteri bilgilerini güncelleyin." : "Rehbere yeni bir müşteri ekleyin."}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Vazgeç
          </Button>
          <Button onClick={submit}>
            <UserPlus size={16} /> {customer ? "Güncelle" : "Kaydet"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Ad Soyad" error={errors.name}>
          <Input
            placeholder="Örn. Ahmet Yılmaz"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Telefon" error={errors.phone}>
            <Input
              type="tel"
              inputMode="tel"
              placeholder="0555 123 45 67"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              onBlur={() => {
                if (isValidPhone(phone)) setPhone(formatPhone(phone));
              }}
            />
          </Field>
          <Field label="İkinci Telefon (opsiyonel)" error={errors.phone2}>
            <Input
              type="tel"
              inputMode="tel"
              placeholder="0555 000 00 00"
              value={phone2}
              onChange={(e) => setPhone2(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Adres (opsiyonel)">
          <Input
            placeholder="Mahalle, cadde, no, daire"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="İlçe">
            <Input value={district} onChange={(e) => setDistrict(e.target.value)} />
          </Field>
          <Field label="Şehir">
            <Input value={city} onChange={(e) => setCity(e.target.value)} />
          </Field>
        </div>
        <Field label="Not (opsiyonel)">
          <Textarea
            rows={2}
            placeholder="Cihaz bilgisi, tercihler, hatırlatmalar…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}
