// ── Dashboard Constants ──

export const INTEREST_MODEL_LABELS: Record<string, string> = {
  COMPOUNDED_BULLET: 'Compounded bullet',
  NON_COMPOUND_MONTHLY: 'Non-compound monthly',
  NON_COMPOUND_BULLET: 'Non-compound bullet',
}

export const MODEL_COLORS: Record<string, string> = {
  COMPOUNDED_BULLET: '#534AB7',
  NON_COMPOUND_MONTHLY: '#2EAE6B',
  NON_COMPOUND_BULLET: '#F5A623',
}
export const MODEL_COLOR_LIST = ['#534AB7', '#2EAE6B', '#F5A623']

export const STATUS_COLORS: Record<string, string> = {
  Active: '#2EAE6B',
  Matured: '#F5A623',
  Defaulted: '#E85555',
  Restructured: '#534AB7',
}

export const METRIC_INFO: Record<string, string> = {
  'Overdue amount': 'The single most urgent number. The total outstanding balance across all overdue repayment entries — repayments that were due but have not been fully paid.',
  'Due this month': 'Cash planning. The total repayment obligation for the current calendar month — know what you need before the month ends, not after.',
  'Total principal': 'The headline number — how much borrowed capital you are currently responsible for. Tracks whether the portfolio is growing or contracting over time.',
  'Blended eff. rate': 'The true annual cost of all borrowed capital, weighted by principal. Enables you to assess whether your cost of capital is improving or worsening as you negotiate new loan terms.',
  'Loan status breakdown': 'A portfolio snapshot — see at a glance what proportion of your capital is in each loan state (Active, Matured, Defaulted, Restructured), both by count and by dollar value.',
  'Interest model mix': 'The mix of interest models determines the shape of future cash demands. A portfolio heavy in bullet loans creates lumpy, large, infrequent obligations. Monthly interest loans spread the load.',
  'Cash flow forecast': 'The most operationally important forward-looking metric. Because the portfolio contains a mix of monthly-interest and bullet loans, cash demands are uneven. See what is coming, not just what has been paid.',
  'Maturing soon': 'Bullet loans create large one-off obligations at maturity. You need weeks of lead time to plan the cash. This surfaces loans approaching their maturity date sorted by urgency.',
  'Overdue severity': 'Loans ranked by days since the oldest unpaid repayment. One loan 90 days overdue is more serious than three loans 5 days overdue. Shows total outstanding per loan.',
  'Investor concentration': 'If one investor holds a disproportionate share of the portfolio and that relationship becomes strained, your exposure is severe. This tracks how concentrated the capital base is.',
  'Collection performance': 'A falling collection rate is an early warning signal before loans formally go overdue. It tells you whether payments are being received reliably over time.',
  'Total interest cost': 'Shows the full cost of borrowed capital — both what has already been incurred and what is still to be paid. Helps you understand the true burden of active loans.',
  'Renewal candidates': 'Proactively surfaces which investor relationships are healthy enough to offer renewal terms — before a loan simply lapses at maturity.',
  'Portfolio health': 'A single composite number (0–100) that tells you whether the portfolio is healthy enough to move on with your day, or whether you need to dig deeper.',
  'Portfolio timing': 'Two weighted-average timing signals for the portfolio. Days run tells you how seasoned the book is. Days to maturity tells you how much runway remains before obligations come due.',
  'Collection rate': 'Percentage of expected repayment amounts actually collected to date. Calculated as total payments received divided by total amounts due. A falling rate is an early warning signal.',
  'Repayments on track': 'Percentage of due repayment value that is NOT overdue. Measures how much of your expected collections are being paid on time. 100% means every due payment has been made.',
  'Diversification': 'How spread out your capital is across investors. A single investor holding the entire portfolio scores 0% — if that relationship sours, your entire book is at risk. Aim for no single investor above 25%.',
  'Task completion': 'Percentage of due tasks that were completed on time. Overdue open or in-progress tasks pull the score down. Measures operational discipline.',
}

export const SECTION_SUBTITLE: Record<string, string> = {
  'Loan status breakdown': 'What proportion of your capital is in each loan state — by count and dollar value.',
  'Interest model mix': 'How your loans are split across interest models — bullet-heavy portfolios create lumpy cash demands.',
  'Cash flow forecast': 'Projected repayment obligations in 30-day windows. See what\'s coming, not just what\'s been paid.',
  'Maturing soon': 'Loans approaching maturity, sorted by urgency. Plan cash for settlement or renewal.',
  'Overdue severity': 'Loans ranked by days since oldest unpaid repayment — the longer overdue, the higher the risk.',
  'Investor concentration': 'How concentrated your capital base is. High single-investor exposure increases risk.',
  'Collection performance': 'Are payments being received reliably? A falling rate is an early warning signal.',
  'Total interest cost': 'The full cost of borrowed capital — accrued to date vs still to be paid.',
  'Renewal candidates': 'Loans approaching maturity with strong repayment records — offer renewal before they lapse.',
  'Portfolio health': 'Composite 0–100 score based on collection rate, overdue exposure, and maturity performance.',
  'Portfolio timing': 'How seasoned the book is and how much runway remains — weighted by principal.',
}
