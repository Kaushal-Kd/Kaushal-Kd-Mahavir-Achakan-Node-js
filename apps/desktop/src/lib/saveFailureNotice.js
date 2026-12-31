import { EARLIER_CHANGE_UNSAVED } from '../services/deliverySettlementSyncQueue.js';

import { getApiErrorMessage } from './apiError.js';

/**
 * Explains a booking that did not save: the reason, and what to do next.
 * @param {unknown} error
 * @param {{ isEditMode: boolean, openUnsaved: () => void }} context
 */
export function bookingSaveFailureNotice(error, { isEditMode, openUnsaved }) {
  const title = isEditMode ? 'Booking changes not saved' : 'Booking not saved';
  if (error?.code === EARLIER_CHANGE_UNSAVED) {
    return {
      title,
      message: error.message,
      steps: [
        'Open the unsaved list.',
        'Press Retry on the earlier change, or Remove if it is not needed.',
        'Come back here and press Save again. Your entries stay on this screen.',
      ],
      actionLabel: 'Open unsaved list',
      onAction: openUnsaved,
    };
  }
  if (!error?.response && (error?.request || error?.code === 'ERR_NETWORK')) {
    return {
      title,
      message: 'No reply from the server. The internet may be slow or disconnected.',
      steps: isEditMode
        ? ['Check the internet connection.', 'Press Save again.']
        : [
            'Check the internet connection.',
            'Look in Bookings first: if this booking is already there, do not save it again.',
            'If it is not there, press Save again. Your entries stay on this screen.',
          ],
    };
  }
  return {
    title,
    message: getApiErrorMessage(error, 'The server did not accept this booking.'),
    steps: [
      'Correct the reason shown above. Your entries are still on this screen.',
      'Press Save again. Until then none of these changes are in the booking.',
    ],
  };
}

export function bookingEditWaitingNotice({ orderNumber, online, openUnsaved }) {
  return {
    title: 'Booking changes not saved yet',
    message: `Changes to ${orderNumber || 'this booking'} are kept only on this computer. ${
      online ? 'The server could not be reached.' : 'There is no internet connection.'
    }`,
    steps: [
      'Keep this computer on. It saves on its own when the server can be reached.',
      'Open the booking later and check that the changes are there.',
      'Do not make the same changes again from another computer.',
    ],
    actionLabel: 'Open unsaved list',
    onAction: openUnsaved,
  };
}
