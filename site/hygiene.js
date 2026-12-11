/* Plumbline · Identity hygiene controls: catalogue and the SQL behind each control.
   Loaded before app.js. The app evaluates the same rules in JavaScript; tests check both give the same findings. */
(function () {
  const TODAY = "DATE '2026-12-11'";
  const PRIV = `EXISTS (SELECT 1 FROM account_entitlements x JOIN entitlements e ON e.entitlement_id = x.entitlement_id
              WHERE x.account_id = a.account_id AND (e.privileged = 1 OR e.risk_level = 4))`;
  const C = [
    { code: 'HYG-01', name: 'Dormant account', sev: 'medium', scope: 'account', icon: 'clock',
      short: 'No sign-in for the chosen number of days, or never signed in since it was created.',
      why: 'Unused accounts are rarely watched. If the password leaks or the owner has moved on, nobody notices someone using it.',
      rec: 'Revoke when idle 90+ days or never used. Keep with justification when the person is on leave. Otherwise investigate.',
      sql: d => `-- HYG-01 · Dormant account
-- No sign-in for ${d}+ days (change the number to 30, 60 or 90), or never signed in since creation
SELECT 'HYG-01' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, a.created_at, a.last_login_at,
       date_diff('day', COALESCE(a.last_login_at, a.created_at), ${TODAY}) AS days_idle,
       a.last_login_at IS NULL AS never_signed_in
FROM accounts a
WHERE a.status = 'Enabled'
  AND date_diff('day', COALESCE(a.last_login_at, a.created_at), ${TODAY}) >= ${d}
ORDER BY days_idle DESC;` },
    { code: 'HYG-02', name: 'One account, several national IDs', sev: 'high', scope: 'account', icon: 'link',
      short: 'A single account is linked to two or more national ID numbers (Teudat Zehut).',
      why: 'An account should belong to exactly one person. Two IDs usually mean a bad merge or shared credentials, so actions cannot be tied to one individual.',
      rec: 'Investigate: find out whose account it really is, then unlink the wrong ID.',
      sql: () => `-- HYG-02 · One account linked to 2+ national IDs
SELECT 'HYG-02' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username,
       count(DISTINCT n.national_id) AS id_count,
       string_agg(DISTINCT CAST(n.national_id AS VARCHAR), ', ') AS national_ids
FROM account_national_ids n
JOIN accounts a ON a.account_id = n.account_id
WHERE a.status = 'Enabled'
GROUP BY a.account_id, a.identity_id, a.app_id, a.username
HAVING count(DISTINCT n.national_id) >= 2;` },
    { code: 'HYG-03', name: 'Duplicate identity', sev: 'high', scope: 'account', icon: 'user',
      short: 'The same national ID has two or more enabled accounts in the same application.',
      why: 'One person with two accounts in the same system can split duties across them and hide what they really have access to.',
      rec: 'Revoke the account that is not linked to the HR record. If both are linked, investigate.',
      sql: () => `-- HYG-03 · Same national ID, 2+ enabled accounts in one application
WITH dup AS (
  SELECT a.app_id, n.national_id, count(DISTINCT a.account_id) AS accounts_in_app
  FROM account_national_ids n JOIN accounts a ON a.account_id = n.account_id
  WHERE a.status = 'Enabled'
  GROUP BY a.app_id, n.national_id
  HAVING count(DISTINCT a.account_id) >= 2)
SELECT 'HYG-03' AS code, a.account_id, a.identity_id, CAST(d.national_id AS VARCHAR) AS subject,
       a.app_id, a.username, d.accounts_in_app
FROM dup d
JOIN account_national_ids n ON n.national_id = d.national_id
JOIN accounts a ON a.account_id = n.account_id AND a.app_id = d.app_id AND a.status = 'Enabled'
GROUP BY a.account_id, a.identity_id, d.national_id, a.app_id, a.username, d.accounts_in_app;` },
    { code: 'HYG-04', name: 'Invalid identity data', sev: 'medium', scope: 'account', icon: 'alert',
      short: 'Bad national ID check digit, missing employee number, or a name that does not match HR.',
      why: 'If the data that links an account to a person is wrong, automatic joiner, mover and leaver processes cannot find the account and it is skipped.',
      rec: 'Investigate and correct the data at the source. Revoke if the account cannot be tied to a person.',
      sql: () => `-- HYG-04 · Invalid or malformed identity data (three checks)
WITH digits AS (   -- Israeli ID: weights 1,2,1,2..., add the digits of each product, the total must end in 0
  SELECT n.account_id, CAST(n.national_id AS VARCHAR) AS nid,
         CAST(substr(CAST(n.national_id AS VARCHAR), g.i, 1) AS INTEGER) * (2 - g.i % 2) AS prod
  FROM account_national_ids n CROSS JOIN generate_series(1, 9) AS g(i)),
chk AS (SELECT account_id, nid, sum(prod // 10 + prod % 10) AS s FROM digits GROUP BY account_id, nid)
SELECT 'HYG-04' AS code, a.account_id, a.identity_id, 'checksum' AS subject, a.app_id, a.username,
       'National ID ' || c.nid || ' fails the check digit' AS problem
FROM chk c JOIN accounts a ON a.account_id = c.account_id
WHERE a.status = 'Enabled' AND c.s % 10 <> 0
UNION ALL
SELECT 'HYG-04', a.account_id, a.identity_id, 'employee_no', a.app_id, a.username, 'Employee number is missing on the account'
FROM accounts a JOIN account_profile p ON p.account_id = a.account_id
WHERE a.status = 'Enabled' AND a.identity_id IS NOT NULL AND p.employee_no IS NULL
UNION ALL
SELECT 'HYG-04', a.account_id, a.identity_id, 'name', a.app_id, a.username,
       'App name "' || p.display_name || '" differs from HR name "' || h.full_name || '"'
FROM accounts a JOIN account_profile p ON p.account_id = a.account_id
JOIN hr_feed h ON h.identity_id = a.identity_id
WHERE a.status = 'Enabled' AND lower(trim(p.display_name)) <> lower(trim(h.full_name));` },
    { code: 'HYG-05', name: 'Orphaned account', sev: 'high', scope: 'account', icon: 'alert',
      short: 'An enabled personal account with no matching person in the HR feed.',
      why: 'Nobody is accountable for it. Orphaned accounts are a favourite way in for attackers because nobody notices them being used.',
      rec: 'Revoke, unless the owner can show who it belongs to.',
      sql: () => `-- HYG-05 · Orphaned account: enabled user account with no HR record
SELECT 'HYG-05' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, a.created_at, a.last_login_at
FROM accounts a
LEFT JOIN hr_feed h ON h.identity_id = a.identity_id
WHERE a.status = 'Enabled' AND a.account_type = 'User' AND h.identity_id IS NULL;` },
    { code: 'HYG-06', name: 'Leaver with access', sev: 'critical', scope: 'account', icon: 'user',
      short: 'HR says the person has left, but the account is still enabled.',
      why: 'A former employee can still sign in. This is the classic audit finding and a real data-theft risk.',
      rec: 'Revoke now.',
      sql: () => `-- HYG-06 · Terminated in HR, account still enabled
SELECT 'HYG-06' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, h.termination_date, a.last_login_at,
       date_diff('day', h.termination_date, ${TODAY}) AS days_since_exit
FROM hr_feed h
JOIN accounts a ON a.identity_id = h.identity_id
WHERE h.status = 'Terminated' AND a.status = 'Enabled'
ORDER BY days_since_exit DESC;` },
    { code: 'HYG-07', name: 'Mover with residual access', sev: 'high', scope: 'entitlement', icon: 'fwd',
      short: 'Access granted before an internal transfer that is not part of the new role.',
      why: 'People collect access as they move. A payments clerk who moves to treasury should not keep the old payment rights.',
      rec: 'Revoke. Investigate instead if the permission was used in the last 30 days.',
      sql: () => `-- HYG-07 · Mover with residual access (transfer in the last 12 months)
SELECT 'HYG-07' AS code, a.account_id, a.identity_id, ae.assignment_id AS subject,
       a.app_id, e.name AS entitlement, h.previous_department, h.department AS new_department,
       h.transfer_date, ae.granted_at, ae.granted_via, ae.last_used_at
FROM hr_feed h
JOIN accounts a ON a.identity_id = h.identity_id AND a.status = 'Enabled'
JOIN account_entitlements ae ON ae.account_id = a.account_id
JOIN entitlements e ON e.entitlement_id = ae.entitlement_id
WHERE h.transfer_date IS NOT NULL
  AND date_diff('day', h.transfer_date, ${TODAY}) <= 365
  AND ae.granted_via IN ('request', 'direct')
  AND ae.granted_at < h.transfer_date
  AND NOT EXISTS (SELECT 1 FROM identities i
                  JOIN roles r ON r.team = i.team
                  JOIN role_entitlements re ON re.role_id = r.role_id
                  WHERE i.identity_id = h.identity_id AND re.entitlement_id = ae.entitlement_id);` },
    { code: 'HYG-08', name: 'Service or shared account misuse', sev: 'high', scope: 'account', icon: 'shield',
      short: 'A service or shared account that people sign in to interactively, or that has no owner.',
      why: 'Shared and robot accounts cannot be tied to one person. Without an owner nobody rotates the password or removes the account.',
      rec: 'Investigate: name an owner, stop interactive use, or replace with named accounts.',
      sql: () => `-- HYG-08 · Service or shared account: interactive use or no owner
SELECT 'HYG-08' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, a.account_type, p.is_shared, p.owner_id,
       p.interactive_logins_30d,
       CASE WHEN p.owner_id IS NULL AND p.interactive_logins_30d > 0 THEN 'No owner and interactive sign-ins'
            WHEN p.owner_id IS NULL THEN 'No owner' ELSE 'Interactive sign-ins' END AS problem
FROM accounts a JOIN account_profile p ON p.account_id = a.account_id
WHERE a.status = 'Enabled'
  AND (a.account_type = 'Service' OR p.is_shared = 1)
  AND (p.owner_id IS NULL OR p.interactive_logins_30d > 0);` },
    { code: 'HYG-09', name: 'Unused entitlement', sev: 'low', scope: 'entitlement', icon: 'queue',
      short: 'A permission never used, or not used for 90 days, although it was granted 90+ days ago.',
      why: 'Every unused permission is risk with no business value. Removing it shrinks what an attacker or insider could do.',
      rec: 'Revoke when it is privileged or was requested. Keep with justification when it comes from the role.',
      sql: () => `-- HYG-09 · Entitlement never used, or unused for 90+ days (birthright access excluded)
SELECT 'HYG-09' AS code, a.account_id, a.identity_id, ae.assignment_id AS subject,
       a.app_id, e.name AS entitlement, e.privileged, ae.granted_via, ae.granted_at, ae.last_used_at,
       date_diff('day', COALESCE(ae.last_used_at, ae.granted_at), ${TODAY}) AS days_unused
FROM account_entitlements ae
JOIN accounts a ON a.account_id = ae.account_id AND a.status = 'Enabled'
JOIN entitlements e ON e.entitlement_id = ae.entitlement_id
WHERE ae.granted_via <> 'birthright'
  AND date_diff('day', ae.granted_at, ${TODAY}) >= 90
  AND (ae.last_used_at IS NULL OR date_diff('day', ae.last_used_at, ${TODAY}) >= 90)
ORDER BY days_unused DESC;` },
    { code: 'HYG-10', name: 'Stale password', sev: 'medium', scope: 'account', icon: 'refresh',
      short: 'The password has not been changed for 365 days or more.',
      why: 'The longer a password lives, the more places it has been typed, shared or leaked.',
      rec: 'Investigate and rotate. Service accounts with a named owner can be kept with a justification.',
      sql: () => `-- HYG-10 · Password not rotated for 365+ days
SELECT 'HYG-10' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, a.account_type, p.password_last_set,
       date_diff('day', p.password_last_set, ${TODAY}) AS password_age_days
FROM accounts a JOIN account_profile p ON p.account_id = a.account_id
WHERE a.status = 'Enabled'
  AND date_diff('day', p.password_last_set, ${TODAY}) >= 365
ORDER BY password_age_days DESC;` },
    { code: 'HYG-11', name: 'No MFA on privileged account', sev: 'high', scope: 'account', icon: 'shield',
      short: 'A person with admin-level access who has not enrolled in multi-factor authentication.',
      why: 'A stolen password alone is enough to take over an admin account. MFA is the cheapest control that stops this.',
      rec: 'Investigate and enrol the person. Keep with justification only with a dated exception.',
      sql: () => `-- HYG-11 · Privileged access without MFA
SELECT 'HYG-11' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, p.mfa_enrolled
FROM accounts a JOIN account_profile p ON p.account_id = a.account_id
WHERE a.status = 'Enabled' AND a.account_type = 'User' AND p.mfa_enrolled = 0
  AND ${PRIV};` },
    { code: 'HYG-12', name: 'Privileged access anomaly', sev: 'high', scope: 'account', icon: 'alert',
      short: 'An admin account signed in at night (22:00 to 05:00) or from outside Israel in the last 30 days.',
      why: 'Attackers use admin accounts when nobody is watching and from unusual places. A pattern change is often the first sign.',
      rec: 'Investigate with the account holder. Revoke if they cannot explain it.',
      sql: () => `-- HYG-12 · Privileged account: off-hours or foreign sign-in in the last 30 days
SELECT 'HYG-12' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, count(*) AS odd_sign_ins,
       max(ev.event_at) AS latest, string_agg(DISTINCT ev.country, ', ') AS countries
FROM login_events ev
JOIN accounts a ON a.account_id = ev.account_id AND a.status = 'Enabled'
WHERE ev.event_at >= TIMESTAMP '2026-11-11 12:00:00'
  AND (hour(ev.event_at) < 5 OR hour(ev.event_at) >= 22 OR ev.country <> 'IL')
  AND ${PRIV}
GROUP BY a.account_id, a.identity_id, a.app_id, a.username;` },
    { code: 'HYG-13', name: 'No manager or owner', sev: 'low', scope: 'account', icon: 'user',
      short: 'The person behind the account has no manager in the HR feed.',
      why: 'Without a manager nobody can approve or review the access. Reviews bounce to the application owner and are often rubber-stamped.',
      rec: 'Investigate: get HR to assign a manager. Service and shared accounts without an owner are covered by HYG-08.',
      sql: () => `-- HYG-13 · Account whose person has no manager in the HR feed
SELECT 'HYG-13' AS code, a.account_id, a.identity_id, '' AS subject,
       a.app_id, a.username, h.full_name, h.department
FROM accounts a
JOIN hr_feed h ON h.identity_id = a.identity_id
JOIN identities i ON i.identity_id = a.identity_id
WHERE a.status = 'Enabled' AND h.manager_id IS NULL
  AND i.job_title <> 'Chief Executive Officer';` }
  ];
  window.PLUMB_HYG = { CONTROLS: C, TODAY: '2026-12-11' };
})();
