"use client";
import { createContext, useContext } from "react";

export interface PublicConfig {
  mode: "live" | "demo";
  region: string;
  apiBase: string;
  writesEnabled: boolean;
}

export const ConfigContext = createContext<PublicConfig>({ mode: "demo", region: "eu", apiBase: "", writesEnabled: true });
export const useConfig = () => useContext(ConfigContext);
