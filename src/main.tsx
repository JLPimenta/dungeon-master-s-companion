import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { setupNativePlatform } from "@/native/setup";

setupNativePlatform();

createRoot(document.getElementById("root")!).render(<App />);
