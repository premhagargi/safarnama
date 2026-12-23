import { useRef, type ComponentRef } from "react";
import type { LayoutChangeEvent, TextInput } from "react-native";
import type { KeyboardAwareScrollViewRef } from "react-native-keyboard-controller";

type Input = ComponentRef<typeof TextInput>;

/** Knows where each part of a long form is, to bring the one that needs fixing into view and put the cursor in it. */
export function usePlaces() {
  const scroll = useRef<KeyboardAwareScrollViewRef>(null);
  const tops = useRef(new Map<string, number>());
  const inputs = useRef(new Map<string, Input>());
  return {
    scroll,
    mark: (part: string, e: LayoutChangeEvent) => void tops.current.set(part, e.nativeEvent.layout.y),
    keep: (field: string, node: Input | null) => void (node ? inputs.current.set(field, node) : inputs.current.delete(field)),
    focus: (field: string) => inputs.current.get(field)?.focus(),
    show: (field: string, part = field) => {
      const y = tops.current.get(part);
      if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
      inputs.current.get(field)?.focus();
    },
  };
}
