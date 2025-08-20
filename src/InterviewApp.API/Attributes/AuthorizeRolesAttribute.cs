using Microsoft.AspNetCore.Authorization;

namespace InterviewApp.API.Attributes;

/// <summary>
/// Custom authorization attribute for role-based access control
/// </summary>
public class AuthorizeRolesAttribute : AuthorizeAttribute
{
    public AuthorizeRolesAttribute(params string[] roles)
    {
        Roles = string.Join(",", roles);
    }
}

/// <summary>
/// Authorization attribute for Super Admin only access
/// </summary>
public class AuthorizeSuperAdminAttribute : AuthorizeAttribute
{
    public AuthorizeSuperAdminAttribute()
    {
        Policy = "SuperAdminOnly";
    }
}

/// <summary>
/// Authorization attribute for HR only access
/// </summary>
public class AuthorizeHRAttribute : AuthorizeAttribute
{
    public AuthorizeHRAttribute()
    {
        Policy = "HROnly";
    }
}

/// <summary>
/// Authorization attribute for Interviewer only access
/// </summary>
public class AuthorizeInterviewerAttribute : AuthorizeAttribute
{
    public AuthorizeInterviewerAttribute()
    {
        Policy = "InterviewerOnly";
    }
}

/// <summary>
/// Authorization attribute for HR or Interviewer access
/// </summary>
public class AuthorizeHROrInterviewerAttribute : AuthorizeAttribute
{
    public AuthorizeHROrInterviewerAttribute()
    {
        Policy = "HROrInterviewer";
    }
}