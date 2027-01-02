import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/fraunces";
import "@fontsource-variable/manrope";
import "@fontsource-variable/doto";
import "@fontsource/quicksand/600.css";
import "@fontsource/quicksand/700.css";
import App from "./App";
import { ConfirmProvider } from "./ui/Modal";
import "./styles.css";
import "./theme";
import VideoBackground from "./shell/VideoBackground";

if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
createRoot(document.getElementById("root")!).render(<BrowserRouter future={{ v7_startTransition: false, v7_relativeSplatPath: true }}><VideoBackground /><ConfirmProvider><App /></ConfirmProvider></BrowserRouter>);
