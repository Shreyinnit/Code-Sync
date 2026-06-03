import { StateEffect, StateField } from "@codemirror/state"
import { Decoration, DecorationSet, EditorView } from "@codemirror/view"

export interface UserEdit {
    username: string
    color: string
    from: number
    to: number
}

// Dispatch this effect to update which ranges are highlighted per user
export const setUserEditsEffect = StateEffect.define<UserEdit[]>()

export const userEditsField = StateField.define<DecorationSet>({
    create: () => Decoration.none,

    update(decos, tr) {
        // Keep existing marks mapped through any local document changes
        decos = decos.map(tr.changes)

        for (const effect of tr.effects) {
            if (effect.is(setUserEditsEffect)) {
                const marks = []

                for (const edit of effect.value) {
                    const from = Math.max(
                        0,
                        Math.min(edit.from, tr.newDoc.length),
                    )
                    const to = Math.max(
                        from,
                        Math.min(edit.to, tr.newDoc.length),
                    )
                    if (from >= to) continue

                    marks.push(
                        Decoration.mark({
                            inclusive: true,
                            attributes: {
                                // Semi-transparent fill + bottom border in the user's color
                                style: `background-color: ${edit.color}33; border-bottom: 2px solid ${edit.color}`,
                                title: `Edited by ${edit.username}`,
                            },
                        }).range(from, to),
                    )
                }

                decos =
                    marks.length > 0
                        ? Decoration.set(
                              marks.sort(
                                  (a, b) => a.from - b.from || a.to - b.to,
                              ),
                              true,
                          )
                        : Decoration.none
            }
        }
        return decos
    },

    provide: (f) => EditorView.decorations.from(f),
})
