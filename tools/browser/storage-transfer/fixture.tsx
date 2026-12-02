import { createRoot } from "react-dom/client";
import { StorageLotTransferDialog } from "@/components/locations/StorageLotTransferDialog";
import type { StorageUnit } from "@/features/storage-locations/types";

declare global {
  interface Window {
    storageTransferTest: { mode: string; calls: number; refreshes: number };
  }
}
const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const unit = (
  n: number,
  label: string,
  parentId: string | null,
  holdsSpecimens: boolean,
  archivedAt: string | null = null,
): StorageUnit => ({
  id: id(n),
  label,
  parentId,
  holdsSpecimens,
  archivedAt,
  unitType: parentId ? "Drawer" : "Room",
  storageType: "Dry storage",
  size: null,
  capacity: null,
  createdAt: "2026-12-02",
  updatedAt: "2026-12-02",
});
const source = unit(2, "Source drawer", id(1), true);
const units = [
  unit(1, "Room A", null, false),
  source,
  unit(3, "Destination drawer", id(1), true),
  unit(4, "Archived drawer", id(1), true, "2026-12-01"),
  unit(5, "Grouping unit", id(1), false),
];
const item = {
  lot: {
    id: id(10),
    conditionClass: "Good",
    quantity: 12,
    updatedAt: "2026-12-02",
  },
  specimen: {
    id: id(11),
    commonName: "Synthetic beetle",
    scientificName: "Syntheticus test",
    accessionNumber: "DEMO-001",
    specimenCategory: "Insect",
    status: "UNCATALOGED",
  },
};
createRoot(document.getElementById("root")!).render(
  <StorageLotTransferDialog
    item={item}
    unit={source}
    units={
      window.storageTransferTest.mode === "none"
        ? units.filter((entry) => entry.id !== id(3))
        : units
    }
  />,
);
