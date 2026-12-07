import { Editor, type Tool } from "@csuite/canvas";
import type { ProjectStore } from "@csuite/document";
import { useEffect, useRef } from "react";
import classes from "./Canvas.module.css";

type CanvasProps = {
  store: ProjectStore;
  tool: Tool;
};

export function Canvas({ store, tool }: CanvasProps) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);

  useEffect(() => {
    const instance = new Editor(host.current!, store);
    editor.current = instance;
    void instance.init();
    return () => {
      instance.destroy();
      editor.current = null;
    };
  }, [store]);

  useEffect(() => {
    editor.current?.setTool(tool);
  }, [tool]);

  return <div ref={host} className={classes.host} />;
}
