/**
 * Inline text states shared by the Payload editor and the frontend converter.
 * Keep this file free of Payload/React imports so both sides can use it.
 */
export const textState = {
  highlight: {
    ink: {
      label: 'Highlight',
      css: {
        'background-color': '#F9AB00',
        color: '#1F1A17',
        padding: '0 .15em',
      },
    },
  },
} as const
