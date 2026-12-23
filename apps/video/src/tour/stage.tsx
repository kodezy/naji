import { createContext, type ReactNode, useContext } from "react";

export type Device = "desktop" | "mobile";

export const CHAT_WIDTH = 560;
export const CHAT_GAP = 24;
export const COMPACT_BOTTOM = 100;
export const WIDE_BOTTOM = 68;

const WIDTHS: Record<Device, number> = { desktop: 1480, mobile: 560 };

const DeviceContext = createContext<Device>("desktop");

type StageProps = {
  device: Device;
  width: number;
  height: number;
  children: ReactNode;
};

export function Stage({ device, width, height, children }: StageProps) {
  const scale = width / WIDTHS[device];

  return (
    <DeviceContext value={device}>
      <div
        style={{
          position: "relative",
          width: WIDTHS[device],
          height: height / scale,
          scale: String(scale),
          transformOrigin: "0 0",
        }}
      >
        {children}
      </div>
    </DeviceContext>
  );
}

export function useIsCompact(): boolean {
  return useContext(DeviceContext) === "mobile";
}
