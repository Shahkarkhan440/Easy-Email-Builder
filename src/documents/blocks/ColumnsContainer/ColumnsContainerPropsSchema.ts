import { z } from 'zod';

import { ColumnsContainerPropsSchema as BaseColumnsContainerPropsSchema } from 'monto-email-block-columns-container';

const BasePropsShape = BaseColumnsContainerPropsSchema.shape.props.unwrap().unwrap().shape;

const ColumnsContainerPropsSchema = z.object({
  style: BaseColumnsContainerPropsSchema.shape.style,
  props: z
    .object({
      ...BasePropsShape,
      columnsCount: z.number().min(1).max(4).optional().nullable(),
      columns: z.array(z.object({ childrenIds: z.array(z.string()) })).min(1).max(4),
      fixedWidths: z
        .tuple([
          z.number().nullable().optional(),
          z.number().nullable().optional(),
          z.number().nullable().optional(),
          z.number().nullable().optional(),
        ])
        .optional()
        .nullable(),
      /** Phones show the columns one under another (default true; see documents/responsive) */
      stackOnMobile: z.boolean().optional().nullable(),
      /** Two columns only: the second comes first when stacked */
      reverseOnMobile: z.boolean().optional().nullable(),
      /** Columns per row on phones (1 = stacked, the column count = side by side, e.g. 2 for a 2x2 grid of
       * four); unset follows stackOnMobile */
      mobileColumnsPerRow: z.number().int().min(1).max(4).optional().nullable(),
      /** Column widths on phones when the columns stay side by side (as fixedWidths); unset = the desktop ones */
      mobileFixedWidths: z
        .tuple([
          z.number().nullable().optional(),
          z.number().nullable().optional(),
          z.number().nullable().optional(),
          z.number().nullable().optional(),
        ])
        .optional()
        .nullable(),
    })
    .optional()
    .nullable(),
});

export type ColumnsContainerProps = z.infer<typeof ColumnsContainerPropsSchema>;
export default ColumnsContainerPropsSchema;
