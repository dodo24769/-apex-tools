import { useRouter, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, type PressableStateCallbackType, type StyleProp, type ViewStyle } from 'react-native';

/**
 * A tappable card that navigates.
 *
 * Why not `<Link asChild><Pressable style={({ pressed }) => ...}>`: on web,
 * Link's slot drops a FUNCTION style prop, so every card rendered with no
 * background, border or size -- the species tiles collapsed into bare inline
 * text. Navigating from onPress keeps Pressable's own style handling intact on
 * every platform.
 */
export function NavPressable({
  href,
  style,
  children,
  accessibilityLabel,
  accessibilityHint,
}: {
  href: Href;
  style: (state: PressableStateCallbackType) => StyleProp<ViewStyle>;
  children: ReactNode;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const router = useRouter();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={() => router.push(href)}
      style={style}>
      {children}
    </Pressable>
  );
}
