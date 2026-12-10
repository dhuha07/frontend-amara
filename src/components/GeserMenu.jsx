import { useEffect, useRef } from "react";
import { pasangGeserMenu } from "../utils/geserMenu";

// Tidak menampilkan apa pun: hanya memasang gerakan geser untuk sidebar.
export default function GeserMenu({ terbuka, onBuka, onTutup }) {
  const terbaru = useRef({ terbuka, onBuka, onTutup });

  useEffect(() => {
    terbaru.current = { terbuka, onBuka, onTutup };
  }, [terbuka, onBuka, onTutup]);

  useEffect(() => pasangGeserMenu(() => terbaru.current), []);

  return null;
}