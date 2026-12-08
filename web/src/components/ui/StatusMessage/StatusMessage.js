import Alert from '../Alert/Alert';

/**
 * Success message after an action of the back office (« Marque enregistrée. »).
 *
 * The live region (`role="status"`) is always in the page, even when it is empty: screen readers only announce a
 * change inside a region that already exists. A message that appears together with its region may not be read.
 *
 * @param {object} props
 * @param {import('react').ReactNode} [props.children] The message; nothing is shown when it is empty.
 */
export default function StatusMessage({ children }) {
  return (
    <div role="status">
      {children ? (
        <Alert variant="success" live={false}>
          {children}
        </Alert>
      ) : null}
    </div>
  );
}
